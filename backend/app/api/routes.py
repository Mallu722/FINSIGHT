"""Authenticated, user-scoped /api/v1 REST endpoints for FinSight AI 2.0."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import get_current_user, require_roles
from backend.app.db.models import (
    AuditLogRecord,
    CustomerRecord,
    DatasetRecord,
    ExplanationRecord,
    InterventionRecord,
    ModelRecord,
    MonitoringLogRecord,
    PredictionRecord,
    UserRecord,
)
from backend.app.db.session import get_db
from backend.app.schemas.api import (
    DriftCheckRequest,
    InterventionCreate,
    InterventionUpdate,
    PredictionRequest,
    PredictionResponse,
    TrainModelRequest,
)
from backend.app.services.ml_service import ml_service
from ml.data.eda_runner import compute_eda_summary
from ml.explainability.shap_explainer import compute_global_importance
from ml.fairness.fairness_audit import run_fairness_audit
from ml.features.feature_engineering import FEATURE_REGISTRY
from ml.monitoring.drift import run_drift_report
from ml.segmentation.kmeans_segmenter import run_customer_segmentation
from ml.training.train_pipeline import run_training_benchmark
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS, TARGET_COLUMN, validate_file

router = APIRouter(prefix=settings.api_v1_prefix, tags=["FinSight AI v1"])


def _get_active_model(db: Session, user_id: int) -> ModelRecord | None:
    return db.scalar(
        select(ModelRecord)
        .where(ModelRecord.user_id == user_id, ModelRecord.status == "Approved")
        .order_by(desc(ModelRecord.trained_at))
    )


def _log_audit(db: Session, user_id: int, action: str, rtype: str, rid: str, details: str = "") -> None:
    db.add(AuditLogRecord(user_id=user_id, action=action, resource_type=rtype, resource_id=rid, details=details))
    db.commit()


def _workspace_user_ids(db: Session, current_user: UserRecord) -> list[int]:
    """Return all user IDs sharing a named organization (private if 'Independent')."""
    org = (current_user.organization or "").strip()
    if org and org.lower() != "independent":
        rows = db.execute(select(UserRecord.id, UserRecord.organization)).all()
        matched = [uid for uid, o in rows if (o or "").strip().lower() == org.lower()]
        if matched:
            return matched
    return [current_user.id]


def _get_workspace_active_model(db: Session, uids: list[int]) -> ModelRecord | None:
    """Return latest Approved model across the workspace, falling back to latest trained model."""
    approved = db.scalar(
        select(ModelRecord)
        .where(ModelRecord.user_id.in_(uids), ModelRecord.status == "Approved")
        .order_by(desc(ModelRecord.trained_at))
    )
    if approved:
        return approved
    return db.scalar(
        select(ModelRecord)
        .where(ModelRecord.user_id.in_(uids))
        .order_by(desc(ModelRecord.trained_at))
    )


@router.get("/health")
def api_health() -> dict[str, Any]:
    return {"status": "ok", "service": settings.app_name}


@router.post("/workspace/load-starter", status_code=201)
def load_starter_workspace(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Provision real ML-computed starter portfolio, team reviews, and drift check."""
    from backend.app.services.starter_workspace import provision_starter_workspace

    uids = _workspace_user_ids(db, current_user)
    if db.query(DatasetRecord).filter(DatasetRecord.user_id.in_(uids)).count() == 0:
        provision_starter_workspace(db, current_user)
    return {"status": "ready"}


@router.delete("/workspace/clear")
def clear_workspace(
    current_user: UserRecord = Depends(require_roles("Data Scientist", "Manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Clear workspace datasets, models, predictions, and interventions for fresh upload."""
    uids = _workspace_user_ids(db, current_user)
    pred_ids = db.scalars(select(PredictionRecord.id).where(PredictionRecord.user_id.in_(uids))).all()
    if pred_ids:
        db.query(ExplanationRecord).filter(ExplanationRecord.prediction_id.in_(pred_ids)).delete(synchronize_session=False)
    db.query(PredictionRecord).filter(PredictionRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(InterventionRecord).filter(InterventionRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(MonitoringLogRecord).filter(MonitoringLogRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(CustomerRecord).filter(CustomerRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(ModelRecord).filter(ModelRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(DatasetRecord).filter(DatasetRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.query(AuditLogRecord).filter(AuditLogRecord.user_id.in_(uids)).delete(synchronize_session=False)
    db.commit()
    return {"status": "cleared"}


@router.get("/datasets/template", response_class=PlainTextResponse)
def download_csv_template() -> str:
    """Return an empty header-only CSV template (zero dummy rows) for user uploads."""
    headers = ["customer_id", TARGET_COLUMN, *REQUIRED_FEATURE_COLUMNS]
    return ",".join(headers) + "\n"


@router.get("/overview")
def executive_overview(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    total_customers = db.query(CustomerRecord).filter(CustomerRecord.user_id.in_(uids)).count()
    total_datasets = db.query(DatasetRecord).filter(DatasetRecord.user_id.in_(uids)).count()
    total_predictions = db.query(PredictionRecord).filter(PredictionRecord.user_id.in_(uids)).count()
    total_interventions = db.query(InterventionRecord).filter(InterventionRecord.user_id.in_(uids)).count()

    latest_dataset = db.scalar(
        select(DatasetRecord)
        .where(DatasetRecord.user_id.in_(uids))
        .order_by(desc(DatasetRecord.uploaded_at))
    )
    active_model = _get_workspace_active_model(db, uids)
    all_models = db.scalars(
        select(ModelRecord)
        .where(ModelRecord.user_id.in_(uids))
        .order_by(desc(ModelRecord.trained_at))
        .limit(6)
    ).all()
    latest_drift = db.scalar(
        select(MonitoringLogRecord)
        .where(MonitoringLogRecord.user_id.in_(uids))
        .order_by(desc(MonitoringLogRecord.checked_at))
    )

    holdout_metrics = json.loads(active_model.holdout_metrics_json) if active_model else {}
    seg_report = json.loads(active_model.segmentation_json) if active_model else {}

    # Compute Data Quality Score (% non-missing cells) from latest dataset profile
    data_quality_score: float | None = None
    target_distribution: list[dict[str, Any]] = []
    calculated_insights: list[str] = []

    if latest_dataset:
        prof = json.loads(latest_dataset.profile_json)
        eda = json.loads(latest_dataset.eda_json)
        target_distribution = eda.get("target_distribution", [])
        total_cells = latest_dataset.row_count * max(1, latest_dataset.column_count)
        missing_total = sum(prof.get("missing_counts", {}).values())
        data_quality_score = round(max(0.0, (1.0 - missing_total / max(1, total_cells)) * 100), 1)

        # Compute factual data-supported insights from the latest dataset
        ds_path = Path(latest_dataset.storage_path)
        if ds_path.exists() and latest_dataset.has_target:
            try:
                df_ds = pd.read_csv(ds_path) if ds_path.suffix.lower() == ".csv" else pd.read_excel(ds_path)
                if "RevolvingUtilizationOfUnsecuredLines" in df_ds.columns and TARGET_COLUMN in df_ds.columns:
                    high_util = df_ds[df_ds["RevolvingUtilizationOfUnsecuredLines"] >= 0.70][TARGET_COLUMN].mean()
                    low_util = df_ds[df_ds["RevolvingUtilizationOfUnsecuredLines"] < 0.70][TARGET_COLUMN].mean()
                    if not pd.isna(high_util) and not pd.isna(low_util):
                        calculated_insights.append(
                            f"Borrowers with >=70% credit utilization showed a {high_util * 100:.1f}% observed delinquency rate "
                            f"compared to {low_util * 100:.1f}% below 70%."
                        )
                if "NumberOfTimes90DaysLate" in df_ds.columns and TARGET_COLUMN in df_ds.columns:
                    late90 = df_ds[df_ds["NumberOfTimes90DaysLate"] >= 1][TARGET_COLUMN].mean()
                    clean90 = df_ds[df_ds["NumberOfTimes90DaysLate"] == 0][TARGET_COLUMN].mean()
                    if not pd.isna(late90) and not pd.isna(clean90):
                        calculated_insights.append(
                            f"Accounts with prior 90+ days past-due marks experienced a {late90 * 100:.1f}% delinquency rate "
                            f"versus {clean90 * 100:.1f}% for accounts with zero 90-day delays."
                        )
            except Exception:
                pass

    # Compute live portfolio risk distribution & priority customers across workspace when active model exists
    high_risk_customers: int | None = None
    average_predicted_risk: float | None = None
    risk_distribution: list[dict[str, Any]] = []
    risk_buckets: list[dict[str, Any]] = []
    priority_customers: list[dict[str, Any]] = []

    if active_model:
        cust_rows = db.scalars(
            select(CustomerRecord)
            .where(CustomerRecord.user_id.in_(uids), CustomerRecord.dataset_id == active_model.dataset_id)
            .limit(500)
        ).all()
        if cust_rows:
            band_counts = {"Low": 0, "Medium": 0, "High": 0}
            buckets = [0, 0, 0, 0, 0]
            probs: list[float] = []
            scored_rows: list[dict[str, Any]] = []
            for cr in cust_rows:
                feats = json.loads(cr.features_json)
                res = ml_service.predict(active_model.artifact_path, active_model.segmenter_path, feats)
                p = res["probability"]
                probs.append(p)
                band_counts[res["risk_band"]] = band_counts.get(res["risk_band"], 0) + 1
                b_idx = min(4, int(p * 5))
                buckets[b_idx] += 1
                scored_rows.append(
                    {
                        "customer_id": cr.customer_ref,
                        "probability": p,
                        "risk_band": res["risk_band"],
                        "segment_label": res.get("segment_label") or cr.segment_label,
                        "early_warning_indicators": res.get("early_warning_indicators", []),
                    }
                )
            scored_rows.sort(key=lambda x: x["probability"], reverse=True)
            priority_customers = scored_rows[:8]
            n_scored = len(probs)
            high_risk_customers = band_counts["High"]
            average_predicted_risk = round(sum(probs) / n_scored * 100, 1)
            risk_distribution = [
                {"band": "Low Risk", "count": band_counts["Low"], "key": "Low"},
                {"band": "Medium Risk", "count": band_counts["Medium"], "key": "Medium"},
                {"band": "High Risk", "count": band_counts["High"], "key": "High"},
            ]
            bucket_labels = ["0–20%", "20–40%", "40–60%", "60–80%", "80–100%"]
            risk_buckets = [
                {
                    "bucket": bucket_labels[i],
                    "count": buckets[i],
                    "pct": round(buckets[i] / n_scored * 100, 1),
                }
                for i in range(5)
            ]

    data_quality_summary: dict[str, Any] = {}
    if latest_dataset:
        prof = json.loads(latest_dataset.profile_json)
        missing_total = sum(prof.get("missing_counts", {}).values())
        total_cells = max(1, latest_dataset.row_count * max(1, latest_dataset.column_count))
        data_quality_summary = {
            "schema_consistency_pct": 100.0 if prof.get("passed") else 0.0,
            "missing_values_count": missing_total,
            "missing_values_pct": round(missing_total / total_cells * 100, 2),
            "duplicate_records": prof.get("duplicate_rows", 0),
            "invalid_types_count": len(prof.get("errors", [])),
            "status": "Passed" if prof.get("passed") else "Issues Detected",
        }

    benchmark_models = []
    if active_model:
        raw_bm = json.loads(active_model.benchmark_json)
        for b in raw_bm:
            if b.get("model_name") == "dummy_most_frequent":
                continue
            benchmark_models.append(
                {
                    "model_name": b["model_name"],
                    "roc_auc": b["validation_metrics"].get("roc_auc"),
                    "pr_auc": b["validation_metrics"].get("pr_auc"),
                    "roc_curve": b.get("curves", {}).get("roc", []),
                }
            )

    structured_insights: list[dict[str, str]] = []
    if calculated_insights:
        structured_insights.append({"title": "Primary Risk Driver", "body": calculated_insights[0]})
    if seg_report.get("segments"):
        top_seg = max(seg_report["segments"], key=lambda s: s["customer_count"])
        structured_insights.append(
            {
                "title": "Cluster Concentration",
                "body": f"{top_seg['label']} represents {top_seg['share_pct']}% ({top_seg['customer_count']} records) of profiled borrowers.",
            }
        )
    if active_model and holdout_metrics.get("brier_score") is not None:
        structured_insights.append(
            {
                "title": "Model Calibration",
                "body": f"{active_model.calibration_method.title()} calibration achieved Brier Score {holdout_metrics['brier_score']} at threshold {active_model.chosen_threshold}.",
            }
        )

    recent_experiments = []
    for m in all_models:
        hm = json.loads(m.holdout_metrics_json)
        ds_obj = db.get(DatasetRecord, m.dataset_id)
        recent_experiments.append(
            {
                "id": m.id,
                "name": m.name,
                "algorithm": m.algorithm,
                "version": m.version,
                "dataset_name": ds_obj.name if ds_obj else f"Dataset #{m.dataset_id}",
                "roc_auc": hm.get("roc_auc"),
                "pr_auc": hm.get("pr_auc"),
                "trained_at": m.trained_at.isoformat(),
                "status": m.status,
            }
        )

    all_interventions = db.scalars(
        select(InterventionRecord)
        .where(InterventionRecord.user_id.in_(uids))
        .order_by(desc(InterventionRecord.created_at))
    ).all()
    latest_status_by_cid: dict[str, str] = {}
    reviewer_map: dict[str, dict[str, Any]] = {}
    status_counts = {
        "Pending Review": 0,
        "In Progress": 0,
        "Awaiting Manager Approval": 0,
        "Reviewed": 0,
        "Approved": 0,
        "Escalated": 0,
    }
    pending_approval_cases: list[dict[str, Any]] = []
    for inv in all_interventions:
        if inv.customer_ref not in latest_status_by_cid:
            latest_status_by_cid[inv.customer_ref] = inv.review_status
        status_counts[inv.review_status] = status_counts.get(inv.review_status, 0) + 1
        bucket = reviewer_map.setdefault(
            inv.reviewer,
            {"reviewer": inv.reviewer, "total": 0, "reviewed": 0, "in_progress": 0, "pending": 0},
        )
        bucket["total"] += 1
        if inv.review_status in {"Reviewed", "Approved"}:
            bucket["reviewed"] += 1
        elif inv.review_status in {"In Progress", "Awaiting Manager Approval"}:
            bucket["in_progress"] += 1
        else:
            bucket["pending"] += 1
        if inv.review_status in {"Awaiting Manager Approval", "Pending Review", "In Progress"}:
            pending_approval_cases.append(
                {
                    "id": inv.id,
                    "customer_id": inv.customer_ref,
                    "proposed_action": inv.proposed_action,
                    "reviewer": inv.reviewer,
                    "review_status": inv.review_status,
                    "notes": inv.notes,
                    "outcome": inv.outcome,
                }
            )

    for pc in priority_customers:
        pc["review_status"] = latest_status_by_cid.get(pc["customer_id"], "Unreviewed")

    global_importance = (
        json.loads(active_model.global_importance_json).get("global_importance", [])[:6]
        if active_model
        else []
    )
    fairness_report = json.loads(active_model.fairness_json) if active_model else {}
    pending_models = [
        {
            "id": m.id,
            "name": m.name,
            "algorithm": m.algorithm,
            "version": m.version,
            "status": m.status,
            "roc_auc": json.loads(m.holdout_metrics_json).get("roc_auc"),
            "trained_at": m.trained_at.isoformat(),
        }
        for m in all_models
        if m.status != "Approved"
    ]
    recent_audits = db.scalars(
        select(AuditLogRecord)
        .where(AuditLogRecord.user_id.in_(uids))
        .order_by(desc(AuditLogRecord.created_at))
        .limit(6)
    ).all()

    return {
        "role": current_user.role,
        "organization": current_user.organization,
        "kpis": {
            "total_customers": total_customers,
            "high_risk_customers": high_risk_customers,
            "average_predicted_risk": average_predicted_risk,
            "total_datasets": total_datasets,
            "total_predictions": total_predictions,
            "total_interventions": total_interventions,
            "data_quality_score": data_quality_score,
            "has_trained_model": active_model is not None,
            "model_version": active_model.version if active_model else None,
            "model_status": active_model.status if active_model else None,
            "champion_algorithm": active_model.algorithm if active_model else None,
            "chosen_threshold": active_model.chosen_threshold if active_model else None,
            "holdout_roc_auc": holdout_metrics.get("roc_auc"),
            "holdout_pr_auc": holdout_metrics.get("pr_auc"),
            "drift_alerts": latest_drift.alert_count if latest_drift else 0,
            "latest_dataset_name": latest_dataset.name if latest_dataset else None,
            "latest_dataset_status": latest_dataset.validation_status if latest_dataset else None,
            "last_updated": (
                active_model.trained_at.isoformat()
                if active_model
                else (latest_dataset.uploaded_at.isoformat() if latest_dataset else None)
            ),
        },
        "risk_distribution": risk_distribution,
        "risk_buckets": risk_buckets,
        "target_distribution": target_distribution,
        "segments": seg_report.get("segments", []),
        "holdout_metrics": holdout_metrics,
        "benchmark_models": benchmark_models,
        "data_quality_summary": data_quality_summary,
        "recent_experiments": recent_experiments,
        "insights": calculated_insights,
        "structured_insights": structured_insights,
        "priority_customers": priority_customers,
        "team_review_summary": {
            "total_reviews": len(all_interventions),
            "pending_count": status_counts["Pending Review"],
            "in_progress_count": status_counts["In Progress"],
            "awaiting_approval_count": status_counts["Awaiting Manager Approval"],
            "reviewed_count": status_counts["Reviewed"] + status_counts["Approved"],
            "approved_count": status_counts["Approved"],
            "escalated_count": status_counts["Escalated"],
            "pending_approval_cases": pending_approval_cases[:10],
            "by_reviewer": sorted(reviewer_map.values(), key=lambda x: x["total"], reverse=True),
        },
        "global_importance": global_importance,
        "fairness_summary": {
            "groups": fairness_report.get("groups", []),
            "demographic_parity_difference": fairness_report.get("demographic_parity_difference"),
            "warnings": fairness_report.get("warnings", []),
            "limitations": fairness_report.get("limitations"),
        },
        "pending_models": pending_models,
        "audit_preview": [
            {
                "id": a.id,
                "action": a.action,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_audits
        ],
    }


@router.post("/datasets/upload", status_code=201)
async def upload_dataset(
    file: UploadFile = File(...),
    current_user: UserRecord = Depends(require_roles("Data Scientist", "Manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")
    safe_name = Path(file.filename).name
    suffix = Path(safe_name).suffix.lower()
    if suffix not in {".csv", ".xlsx"}:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload .csv or .xlsx only.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > settings.max_upload_size_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds maximum upload size limit.")

    user_upload_dir = settings.uploads_dir / f"user_{current_user.id}"
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex[:8]}_{safe_name}"
    dest = user_upload_dir / stored_name
    dest.write_bytes(content)

    try:
        df, report = validate_file(dest, dataset_name=Path(safe_name).stem, require_target=False)
    except ValueError as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    eda_summary = compute_eda_summary(df)
    has_target = TARGET_COLUMN in df.columns

    ds_record = DatasetRecord(
        user_id=current_user.id,
        name=report.dataset_name,
        source="user_upload",
        filename=safe_name,
        storage_path=str(dest),
        row_count=report.row_count,
        column_count=report.column_count,
        has_target=has_target,
        fingerprint_sha256=report.sha256 or "",
        validation_status="passed" if report.passed else "failed",
        profile_json=json.dumps(report.to_dict()),
        eda_json=json.dumps(eda_summary),
    )
    db.add(ds_record)
    db.commit()
    db.refresh(ds_record)

    # Persist real customer rows from the uploaded dataset (capped at 2000 for interactive DB browsing)
    if report.passed:
        id_col = "customer_id" if "customer_id" in df.columns else ("Unnamed: 0" if "Unnamed: 0" in df.columns else None)
        records_to_add: list[CustomerRecord] = []
        for idx, row in df.head(2000).iterrows():
            raw_id = str(row[id_col]) if id_col is not None else f"DS{ds_record.id}_ROW_{idx + 1}"
            feats = {
                col: (None if pd.isna(row[col]) else float(row[col]))
                for col in REQUIRED_FEATURE_COLUMNS
                if col in df.columns
            }
            target_val = int(row[TARGET_COLUMN]) if has_target and not pd.isna(row[TARGET_COLUMN]) else None
            records_to_add.append(
                CustomerRecord(
                    user_id=current_user.id,
                    dataset_id=ds_record.id,
                    customer_ref=raw_id,
                    features_json=json.dumps(feats),
                    target_actual=target_val,
                )
            )
        db.add_all(records_to_add)
        db.commit()

    _log_audit(
        db,
        current_user.id,
        "DATASET_UPLOADED",
        "dataset",
        str(ds_record.id),
        f"Uploaded {safe_name} ({report.row_count} rows, passed={report.passed})",
    )

    return {
        "dataset_id": ds_record.id,
        "validation": report.to_dict(),
        "eda": eda_summary,
    }


@router.get("/datasets")
def list_datasets(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    q = select(DatasetRecord).where(DatasetRecord.user_id.in_(uids))
    rows = db.scalars(q.order_by(desc(DatasetRecord.uploaded_at)).offset(offset).limit(limit)).all()
    total = db.query(DatasetRecord).filter(DatasetRecord.user_id.in_(uids)).count()
    return {
        "total": total,
        "items": [
            {
                "id": r.id,
                "name": r.name,
                "source": r.source,
                "filename": r.filename,
                "row_count": r.row_count,
                "column_count": r.column_count,
                "has_target": r.has_target,
                "fingerprint_sha256": r.fingerprint_sha256,
                "validation_status": r.validation_status,
                "uploaded_at": r.uploaded_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.get("/datasets/{dataset_id}/eda")
def get_dataset_eda(
    dataset_id: int,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ds = db.scalar(select(DatasetRecord).where(DatasetRecord.id == dataset_id, DatasetRecord.user_id.in_(_workspace_user_ids(db, current_user))))
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return {
        "dataset_id": ds.id,
        "name": ds.name,
        "validation": json.loads(ds.profile_json),
        "eda": json.loads(ds.eda_json),
    }


@router.get("/datasets/{dataset_id}/profile")
def get_dataset_profile(
    dataset_id: int,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ds = db.scalar(select(DatasetRecord).where(DatasetRecord.id == dataset_id, DatasetRecord.user_id.in_(_workspace_user_ids(db, current_user))))
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    profile = json.loads(ds.profile_json)
    eda = json.loads(ds.eda_json)
    ds_path = Path(ds.storage_path)
    file_size_bytes = ds_path.stat().st_size if ds_path.exists() else 0

    schema_columns: list[dict[str, str]] = []
    if ds_path.exists():
        df_head = pd.read_csv(ds_path, nrows=5) if ds_path.suffix.lower() == ".csv" else pd.read_excel(ds_path, nrows=5)
        schema_columns = [{"column": str(c), "dtype": str(dt)} for c, dt in df_head.dtypes.items()]

    issues: list[dict[str, Any]] = []
    for col, cnt in profile.get("missing_counts", {}).items():
        if cnt > 0:
            issues.append(
                {
                    "column": col,
                    "issue_type": "Missing Values",
                    "affected_records": cnt,
                    "severity": "Medium" if cnt / max(1, ds.row_count) < 0.25 else "High",
                    "recommended_action": "Median / frequent imputation inside training pipeline",
                    "cleaning_status": "Handled in Pipeline",
                }
            )
    for col, cnt in profile.get("outlier_counts_iqr", {}).items():
        issues.append(
            {
                "column": col,
                "issue_type": "IQR Statistical Outliers",
                "affected_records": cnt,
                "severity": "Low",
                "recommended_action": "Inspect domain validity; preserve valid extremes via RobustScaler",
                "cleaning_status": "Preserved & Scaled",
            }
        )
    for col, cnt in profile.get("infinite_counts", {}).items():
        issues.append(
            {
                "column": col,
                "issue_type": "Infinite Values",
                "affected_records": cnt,
                "severity": "High",
                "recommended_action": "Replace +/-inf with NaN before imputation",
                "cleaning_status": "Cleaned Non-Destructively",
            }
        )

    return {
        "dataset_id": ds.id,
        "name": ds.name,
        "filename": ds.filename,
        "source": ds.source,
        "row_count": ds.row_count,
        "column_count": ds.column_count,
        "has_target": ds.has_target,
        "fingerprint_sha256": ds.fingerprint_sha256,
        "validation_status": ds.validation_status,
        "file_size_bytes": file_size_bytes,
        "uploaded_at": ds.uploaded_at.isoformat(),
        "schema_columns": schema_columns,
        "profile": profile,
        "eda": eda,
        "issues": issues,
    }


@router.post("/models/train", status_code=201)
def train_user_model(
    payload: TrainModelRequest,
    current_user: UserRecord = Depends(require_roles("Data Scientist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.dataset_id, DatasetRecord.user_id.in_(_workspace_user_ids(db, current_user)))
    )
    if not ds:
        raise HTTPException(status_code=404, detail="Selected dataset not found.")
    if ds.validation_status != "passed":
        raise HTTPException(status_code=422, detail="Cannot train on a dataset that failed validation.")
    if not ds.has_target:
        raise HTTPException(status_code=422, detail=f"Dataset must include target column '{TARGET_COLUMN}' for training.")
    if ds.row_count < 50:
        raise HTTPException(status_code=422, detail="Dataset needs at least 50 rows for stratified train/val/holdout split.")

    ds_path = Path(ds.storage_path)
    if not ds_path.exists():
        raise HTTPException(status_code=404, detail="Stored dataset file is missing on disk.")

    existing_count = db.query(ModelRecord).filter(ModelRecord.user_id.in_(_workspace_user_ids(db, current_user))).count()
    version = f"{existing_count + 1}.0.0"
    user_art_dir = settings.artifacts_dir / f"user_{current_user.id}"
    model_path = user_art_dir / f"model_v{version}_{uuid.uuid4().hex[:6]}.joblib"
    seg_path = user_art_dir / f"segmenter_v{version}_{uuid.uuid4().hex[:6]}.joblib"

    try:
        eval_report = run_training_benchmark(
            input_path=ds_path,
            model_out=model_path,
            report_out=None,
            model_version=version,
            cost_fn=payload.cost_fn,
            cost_fp=payload.cost_fp,
            cost_review=payload.cost_review,
            seed=42,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    df = pd.read_csv(ds_path) if ds_path.suffix.lower() == ".csv" else pd.read_excel(ds_path)
    loaded = joblib.load(model_path)
    pipe = loaded["pipeline"]

    global_imp = compute_global_importance(pipe, df, model_version=version)
    seg_report = run_customer_segmentation(df, model_out=seg_path, report_out=None)

    df_clean = df.dropna(subset=[TARGET_COLUMN])
    probs = pipe.predict_proba(df_clean[REQUIRED_FEATURE_COLUMNS])[:, 1]
    fair_report = run_fairness_audit(
        df_clean,
        df_clean[TARGET_COLUMN].astype(int).to_numpy(),
        probs,
        threshold=eval_report["threshold_analysis"]["best_threshold"],
        report_out=None,
    )

    # Challenger governance: keep existing Approved model active; new models require Manager approval
    uids = _workspace_user_ids(db, current_user)
    has_approved = db.scalar(
        select(ModelRecord).where(ModelRecord.user_id.in_(uids), ModelRecord.status == "Approved")
    )
    initial_status = "Candidate" if has_approved else "Validated"

    m_rec = ModelRecord(
        user_id=current_user.id,
        dataset_id=ds.id,
        name=payload.model_name,
        algorithm=eval_report["champion_algorithm"],
        version=version,
        calibration_method=eval_report["calibration_method"],
        chosen_threshold=eval_report["threshold_analysis"]["best_threshold"],
        status=initial_status,
        artifact_path=str(model_path),
        segmenter_path=str(seg_path),
        benchmark_json=json.dumps(eval_report["benchmark_results"]),
        calibration_json=json.dumps(eval_report["calibration_summary"]),
        threshold_json=json.dumps(eval_report["threshold_analysis"]),
        holdout_metrics_json=json.dumps(eval_report["holdout_test_metrics"]),
        global_importance_json=json.dumps(global_imp),
        segmentation_json=json.dumps(seg_report),
        fairness_json=json.dumps(fair_report),
    )
    db.add(m_rec)
    db.commit()
    db.refresh(m_rec)

    _log_audit(
        db,
        current_user.id,
        "MODEL_TRAINED",
        "model",
        str(m_rec.id),
        f"Trained {m_rec.algorithm} v{version} on dataset {ds.name} (ROC-AUC={eval_report['holdout_test_metrics']['roc_auc']})",
    )

    return {
        "model_id": m_rec.id,
        "version": m_rec.version,
        "status": m_rec.status,
        "champion_algorithm": m_rec.algorithm,
        "holdout_test_metrics": eval_report["holdout_test_metrics"],
    }


@router.get("/models")
def list_models(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    rows = db.scalars(
        select(ModelRecord).where(ModelRecord.user_id.in_(uids)).order_by(desc(ModelRecord.trained_at))
    ).all()
    active = _get_workspace_active_model(db, uids)

    return {
        "registered_models": [
            {
                "id": r.id,
                "name": r.name,
                "algorithm": r.algorithm,
                "version": r.version,
                "calibration_method": r.calibration_method,
                "chosen_threshold": r.chosen_threshold,
                "status": r.status,
                "trained_at": r.trained_at.isoformat(),
                "holdout_metrics": json.loads(r.holdout_metrics_json),
            }
            for r in rows
        ],
        "benchmark_comparison": json.loads(active.benchmark_json) if active else [],
        "calibration_summary": json.loads(active.calibration_json) if active else {},
        "threshold_analysis": json.loads(active.threshold_json) if active else {},
        "holdout_test_metrics": json.loads(active.holdout_metrics_json) if active else {},
        "global_importance": json.loads(active.global_importance_json) if active else {},
        "feature_registry": FEATURE_REGISTRY,
    }


@router.post("/predictions", response_model=PredictionResponse, status_code=201)
def create_prediction(
    payload: PredictionRequest,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PredictionResponse:
    uids = _workspace_user_ids(db, current_user)
    active = _get_workspace_active_model(db, uids)
    if not active:
        raise HTTPException(
            status_code=400,
            detail="No trained model found for your account. Upload a dataset and train a model first.",
        )

    ds = db.get(DatasetRecord, active.dataset_id)
    feat_dict = payload.features.model_dump(by_alias=True)
    result = ml_service.predict(active.artifact_path, active.segmenter_path, feat_dict)
    exp = ml_service.explain(active.artifact_path, ds.storage_path if ds else None, feat_dict)

    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id.in_(uids),
            CustomerRecord.customer_ref == payload.customer_id,
        )
    )

    pred_row = PredictionRecord(
        user_id=current_user.id,
        customer_id=cust.id if cust else None,
        customer_ref=payload.customer_id,
        model_id=active.id,
        model_version=result["model_version"],
        probability=result["probability"],
        risk_band=result["risk_band"],
        early_warnings_json=json.dumps(result["early_warning_indicators"]),
    )
    db.add(pred_row)
    db.commit()
    db.refresh(pred_row)

    exp_row = ExplanationRecord(
        prediction_id=pred_row.id,
        method=exp["method"],
        base_value=exp["baseline_probability"],
        contributions_json=json.dumps(exp),
    )
    db.add(exp_row)
    db.commit()

    return PredictionResponse(
        prediction_id=pred_row.id,
        customer_id=pred_row.customer_ref,
        default_probability=pred_row.probability,
        risk_band=pred_row.risk_band,
        model_version=pred_row.model_version,
        predicted_at=pred_row.predicted_at.isoformat(),
        early_warning_indicators=result["early_warning_indicators"],
    )


@router.post("/what-if")
def what_if_simulation(
    payload: PredictionRequest,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    active = _get_workspace_active_model(db, _workspace_user_ids(db, current_user))
    if not active:
        raise HTTPException(status_code=400, detail="Train a model first before running What-If simulations.")

    feat_dict = payload.features.model_dump(by_alias=True)
    result = ml_service.predict(active.artifact_path, active.segmenter_path, feat_dict)
    return {
        "customer_id": payload.customer_id,
        "simulated_probability": result["probability"],
        "simulated_risk_band": result["risk_band"],
        "early_warning_indicators": result["early_warning_indicators"],
        "simulation_notice": "Hypothetical model simulation only — not a guaranteed outcome or causal effect.",
    }


@router.get("/customers")
def list_customers(
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    dataset_id: int | None = Query(None),
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    q = select(CustomerRecord).where(CustomerRecord.user_id.in_(uids))
    count_q = db.query(CustomerRecord).filter(CustomerRecord.user_id.in_(uids))
    if dataset_id is not None:
        q = q.where(CustomerRecord.dataset_id == dataset_id)
        count_q = count_q.filter(CustomerRecord.dataset_id == dataset_id)

    rows = db.scalars(q.offset(offset).limit(limit)).all()
    total = count_q.count()
    active = _get_workspace_active_model(db, uids)

    items = []
    for r in rows:
        feats = json.loads(r.features_json)
        if active:
            pred = ml_service.predict(active.artifact_path, active.segmenter_path, feats)
        else:
            pred = {
                "probability": None,
                "risk_band": "Unscored",
                "segment_label": r.segment_label,
                "early_warning_indicators": ml_service.extract_early_warnings(feats),
            }
        items.append(
            {
                "id": r.id,
                "customer_id": r.customer_ref,
                "dataset_id": r.dataset_id,
                "probability": pred["probability"],
                "risk_band": pred["risk_band"],
                "segment_label": pred["segment_label"] or r.segment_label,
                "early_warning_indicators": pred["early_warning_indicators"],
                "features": feats,
            }
        )
    return {"total": total, "has_model": active is not None, "items": items}


@router.patch("/models/{model_id}/status")
def update_model_status(
    model_id: int,
    status_value: str = Query(..., pattern="^(Candidate|Validated|Approved|Archived)$"),
    current_user: UserRecord = Depends(require_roles("Manager", "Data Scientist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if status_value in {"Approved", "Archived"} and current_user.role != "Manager":
        raise HTTPException(
            status_code=403,
            detail="Only a Manager can approve or archive production models.",
        )

    uids = _workspace_user_ids(db, current_user)
    rec = db.scalar(select(ModelRecord).where(ModelRecord.id == model_id, ModelRecord.user_id.in_(uids)))
    if not rec:
        raise HTTPException(status_code=404, detail="Model not found.")

    if status_value == "Approved":
        others = db.scalars(
            select(ModelRecord).where(ModelRecord.user_id.in_(uids), ModelRecord.status == "Approved")
        ).all()
        for o in others:
            o.status = "Archived"

    rec.status = status_value
    db.commit()
    db.refresh(rec)
    _log_audit(
        db,
        current_user.id,
        "MODEL_STATUS_UPDATED",
        "model",
        str(rec.id),
        f"{current_user.full_name} ({current_user.role}) transitioned v{rec.version} to {status_value}",
    )
    return {"id": rec.id, "version": rec.version, "status": rec.status}


@router.get("/explainability/global")
def get_global_explainability(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    active = _get_workspace_active_model(db, _workspace_user_ids(db, current_user))
    if not active:
        return {"has_data": False, "global_importance": [], "dependence": []}

    g_imp = json.loads(active.global_importance_json)
    ds = db.get(DatasetRecord, active.dataset_id)
    dependence: list[dict[str, float]] = []

    if ds and Path(ds.storage_path).exists():
        try:
            df = pd.read_csv(ds.storage_path) if ds.storage_path.lower().endswith(".csv") else pd.read_excel(ds.storage_path)
            medians = df[REQUIRED_FEATURE_COLUMNS].median(numeric_only=True).to_dict()
            loaded = ml_service._load_joblib(active.artifact_path)
            pipe = loaded["pipeline"]
            for util in [0.0, 0.15, 0.30, 0.45, 0.60, 0.75, 0.90, 1.05, 1.20]:
                row = dict(medians)
                row["RevolvingUtilizationOfUnsecuredLines"] = util
                prob = float(pipe.predict_proba(pd.DataFrame([row]))[:, 1][0])
                dependence.append({"utilization_pct": round(util * 100, 0), "predicted_prob": round(prob * 100, 2)})
        except Exception:
            dependence = []

    return {"has_data": True, "model_version": active.version, "algorithm": active.algorithm, "dependence": dependence, **g_imp}


@router.get("/customers/{customer_id}")
def get_customer_profile(
    customer_id: str,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id.in_(uids),
            CustomerRecord.customer_ref == customer_id,
        )
    )
    if not cust:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")

    feats = json.loads(cust.features_json)
    active = _get_workspace_active_model(db, uids)
    ds = db.get(DatasetRecord, active.dataset_id) if active else None

    risk = (
        ml_service.predict(active.artifact_path, active.segmenter_path, feats)
        if active
        else {"probability": None, "risk_band": "Unscored", "model_version": None, "early_warning_indicators": ml_service.extract_early_warnings(feats), "segment_label": cust.segment_label}
    )
    explanation = (
        ml_service.explain(active.artifact_path, ds.storage_path if ds else None, feats)
        if active
        else None
    )

    interventions = db.scalars(
        select(InterventionRecord)
        .where(InterventionRecord.user_id.in_(uids), InterventionRecord.customer_ref == customer_id)
        .order_by(desc(InterventionRecord.created_at))
    ).all()

    return {
        "customer_id": customer_id,
        "dataset_id": cust.dataset_id,
        "chosen_threshold": active.chosen_threshold if active else None,
        "features": feats,
        "risk": risk,
        "explanation": explanation,
        "interventions": [
            {
                "id": i.id,
                "review_status": i.review_status,
                "proposed_action": i.proposed_action,
                "reviewer": i.reviewer,
                "notes": i.notes,
                "outcome": i.outcome,
                "created_at": i.created_at.isoformat(),
            }
            for i in interventions
        ],
    }


@router.get("/customers/{customer_id}/risk")
def get_customer_risk(
    customer_id: str,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id.in_(uids),
            CustomerRecord.customer_ref == customer_id,
        )
    )
    if not cust:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")
    active = _get_workspace_active_model(db, uids)
    if not active:
        raise HTTPException(status_code=400, detail="Train a model first to score customers.")

    feats = json.loads(cust.features_json)
    pred = ml_service.predict(active.artifact_path, active.segmenter_path, feats)
    return {"customer_id": customer_id, "features": feats, **pred}


@router.get("/customers/{customer_id}/explanation")
def get_customer_explanation(
    customer_id: str,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id.in_(uids),
            CustomerRecord.customer_ref == customer_id,
        )
    )
    if not cust:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")
    active = _get_workspace_active_model(db, uids)
    if not active:
        raise HTTPException(status_code=400, detail="Train a model first to generate explanations.")

    ds = db.get(DatasetRecord, active.dataset_id)
    feats = json.loads(cust.features_json)
    return {"customer_id": customer_id, **ml_service.explain(active.artifact_path, ds.storage_path if ds else None, feats)}


@router.get("/segments")
def get_segments(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    active = _get_workspace_active_model(db, _workspace_user_ids(db, current_user))
    if not active:
        return {"has_data": False, "segments": []}
    return {"has_data": True, **json.loads(active.segmentation_json)}


@router.get("/fairness/report")
def get_fairness_report(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    active = _get_workspace_active_model(db, _workspace_user_ids(db, current_user))
    if not active:
        return {"has_data": False, "groups": []}
    return {"has_data": True, **json.loads(active.fairness_json)}


@router.post("/monitoring/drift", status_code=201)
def run_drift_check(
    payload: DriftCheckRequest,
    current_user: UserRecord = Depends(require_roles("Data Scientist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    ref_ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.reference_dataset_id, DatasetRecord.user_id.in_(uids))
    )
    inc_ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.incoming_dataset_id, DatasetRecord.user_id.in_(uids))
    )
    if not ref_ds or not inc_ds:
        raise HTTPException(status_code=404, detail="Reference or incoming dataset not found.")

    ref_p, inc_p = Path(ref_ds.storage_path), Path(inc_ds.storage_path)
    ref_df = pd.read_csv(ref_p) if ref_p.suffix.lower() == ".csv" else pd.read_excel(ref_p)
    inc_df = pd.read_csv(inc_p) if inc_p.suffix.lower() == ".csv" else pd.read_excel(inc_p)

    report = run_drift_report(ref_df, inc_df, report_out=None)
    log_row = MonitoringLogRecord(
        user_id=current_user.id,
        reference_dataset_id=ref_ds.id,
        incoming_dataset_id=inc_ds.id,
        alert_count=report["alert_count"],
        report_json=json.dumps(report),
    )
    db.add(log_row)
    db.commit()
    db.refresh(log_row)
    return {"monitoring_id": log_row.id, **report}


@router.get("/monitoring/drift")
def get_latest_drift_report(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    latest = db.scalar(
        select(MonitoringLogRecord)
        .where(MonitoringLogRecord.user_id.in_(uids))
        .order_by(desc(MonitoringLogRecord.checked_at))
    )
    if not latest:
        return {"has_data": False, "feature_drifts": []}
    return {"has_data": True, "checked_at": latest.checked_at.isoformat(), **json.loads(latest.report_json)}


@router.get("/interventions")
def list_interventions(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    rows = db.scalars(
        select(InterventionRecord)
        .where(InterventionRecord.user_id.in_(uids))
        .order_by(desc(InterventionRecord.created_at))
    ).all()
    return {
        "items": [
            {
                "id": r.id,
                "customer_id": r.customer_ref,
                "review_status": r.review_status,
                "proposed_action": r.proposed_action,
                "reviewer": r.reviewer,
                "notes": r.notes,
                "outcome": r.outcome,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.post("/interventions", status_code=201)
def create_intervention(
    payload: InterventionCreate,
    current_user: UserRecord = Depends(require_roles("Risk Analyst", "Manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    rec = InterventionRecord(
        user_id=current_user.id,
        customer_ref=payload.customer_id,
        proposed_action=payload.proposed_action,
        reviewer=current_user.full_name,
        notes=payload.notes,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    _log_audit(db, current_user.id, "INTERVENTION_CREATED", "intervention", str(rec.id), payload.proposed_action)
    return {"id": rec.id, "customer_id": rec.customer_ref, "review_status": rec.review_status}


@router.patch("/interventions/{intervention_id}")
def update_intervention(
    intervention_id: int,
    payload: InterventionUpdate,
    current_user: UserRecord = Depends(require_roles("Risk Analyst", "Manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.review_status in {"Approved", "Manager Rejected"} and current_user.role != "Manager":
        raise HTTPException(
            status_code=403,
            detail=(
                "Final case approval is restricted to Managers. "
                "Risk Analysts should submit cases with status 'Awaiting Manager Approval'."
            ),
        )

    uids = _workspace_user_ids(db, current_user)
    rec = db.scalar(
        select(InterventionRecord).where(
            InterventionRecord.id == intervention_id,
            InterventionRecord.user_id.in_(uids),
        )
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Intervention record not found.")
    if payload.review_status is not None:
        rec.review_status = payload.review_status
    if payload.outcome is not None:
        rec.outcome = payload.outcome
    if payload.notes is not None:
        rec.notes = payload.notes
    db.commit()
    db.refresh(rec)

    if payload.review_status == "Approved":
        _log_audit(
            db,
            current_user.id,
            "INTERVENTION_APPROVED",
            "intervention",
            str(rec.id),
            f"Manager {current_user.full_name} approved case {rec.customer_ref}",
        )
    elif payload.review_status == "Awaiting Manager Approval":
        _log_audit(
            db,
            current_user.id,
            "INTERVENTION_SUBMITTED_FOR_APPROVAL",
            "intervention",
            str(rec.id),
            f"Analyst {current_user.full_name} submitted {rec.customer_ref} for Manager approval",
        )
    return {"id": rec.id, "review_status": rec.review_status, "outcome": rec.outcome}


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(30, ge=1, le=100),
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    uids = _workspace_user_ids(db, current_user)
    rows = db.scalars(
        select(AuditLogRecord)
        .where(AuditLogRecord.user_id.in_(uids))
        .order_by(desc(AuditLogRecord.created_at))
        .limit(limit)
    ).all()
    return {
        "items": [
            {
                "id": r.id,
                "action": r.action,
                "resource_type": r.resource_type,
                "resource_id": r.resource_id,
                "details": r.details,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }
