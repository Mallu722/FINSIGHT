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
from backend.app.core.security import get_current_user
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


@router.get("/health")
def api_health() -> dict[str, Any]:
    return {"status": "ok", "service": settings.app_name}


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
    uid = current_user.id
    total_customers = db.query(CustomerRecord).filter(CustomerRecord.user_id == uid).count()
    total_datasets = db.query(DatasetRecord).filter(DatasetRecord.user_id == uid).count()
    total_predictions = db.query(PredictionRecord).filter(PredictionRecord.user_id == uid).count()
    total_interventions = db.query(InterventionRecord).filter(InterventionRecord.user_id == uid).count()

    active_model = _get_active_model(db, uid)
    latest_drift = db.scalar(
        select(MonitoringLogRecord)
        .where(MonitoringLogRecord.user_id == uid)
        .order_by(desc(MonitoringLogRecord.checked_at))
    )

    holdout_metrics = json.loads(active_model.holdout_metrics_json) if active_model else {}
    seg_report = json.loads(active_model.segmentation_json) if active_model else {}

    return {
        "kpis": {
            "total_customers": total_customers,
            "total_datasets": total_datasets,
            "total_predictions": total_predictions,
            "total_interventions": total_interventions,
            "has_trained_model": active_model is not None,
            "model_version": active_model.version if active_model else None,
            "champion_algorithm": active_model.algorithm if active_model else None,
            "holdout_roc_auc": holdout_metrics.get("roc_auc"),
            "holdout_pr_auc": holdout_metrics.get("pr_auc"),
            "drift_alerts": latest_drift.alert_count if latest_drift else 0,
        },
        "segments": seg_report.get("segments", []),
        "holdout_metrics": holdout_metrics,
    }


@router.post("/datasets/upload", status_code=201)
async def upload_dataset(
    file: UploadFile = File(...),
    current_user: UserRecord = Depends(get_current_user),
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
    q = select(DatasetRecord).where(DatasetRecord.user_id == current_user.id)
    rows = db.scalars(q.order_by(desc(DatasetRecord.uploaded_at)).offset(offset).limit(limit)).all()
    total = db.query(DatasetRecord).filter(DatasetRecord.user_id == current_user.id).count()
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
    ds = db.scalar(select(DatasetRecord).where(DatasetRecord.id == dataset_id, DatasetRecord.user_id == current_user.id))
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return {
        "dataset_id": ds.id,
        "name": ds.name,
        "validation": json.loads(ds.profile_json),
        "eda": json.loads(ds.eda_json),
    }


@router.post("/models/train", status_code=201)
def train_user_model(
    payload: TrainModelRequest,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.dataset_id, DatasetRecord.user_id == current_user.id)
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

    existing_count = db.query(ModelRecord).filter(ModelRecord.user_id == current_user.id).count()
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

    # Archive previous approved models for this user
    prev_models = db.scalars(
        select(ModelRecord).where(ModelRecord.user_id == current_user.id, ModelRecord.status == "Approved")
    ).all()
    for pm in prev_models:
        pm.status = "Archived"

    m_rec = ModelRecord(
        user_id=current_user.id,
        dataset_id=ds.id,
        name=payload.model_name,
        algorithm=eval_report["champion_algorithm"],
        version=version,
        calibration_method=eval_report["calibration_method"],
        chosen_threshold=eval_report["threshold_analysis"]["best_threshold"],
        status="Approved",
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
        "champion_algorithm": m_rec.algorithm,
        "holdout_test_metrics": eval_report["holdout_test_metrics"],
    }


@router.get("/models")
def list_models(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    rows = db.scalars(
        select(ModelRecord).where(ModelRecord.user_id == current_user.id).order_by(desc(ModelRecord.trained_at))
    ).all()
    active = _get_active_model(db, current_user.id)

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
    active = _get_active_model(db, current_user.id)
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
            CustomerRecord.user_id == current_user.id,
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
    active = _get_active_model(db, current_user.id)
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
    q = select(CustomerRecord).where(CustomerRecord.user_id == current_user.id)
    count_q = db.query(CustomerRecord).filter(CustomerRecord.user_id == current_user.id)
    if dataset_id is not None:
        q = q.where(CustomerRecord.dataset_id == dataset_id)
        count_q = count_q.filter(CustomerRecord.dataset_id == dataset_id)

    rows = db.scalars(q.offset(offset).limit(limit)).all()
    total = count_q.count()
    active = _get_active_model(db, current_user.id)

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


@router.get("/customers/{customer_id}/risk")
def get_customer_risk(
    customer_id: str,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id == current_user.id,
            CustomerRecord.customer_ref == customer_id,
        )
    )
    if not cust:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")
    active = _get_active_model(db, current_user.id)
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
    cust = db.scalar(
        select(CustomerRecord).where(
            CustomerRecord.user_id == current_user.id,
            CustomerRecord.customer_ref == customer_id,
        )
    )
    if not cust:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")
    active = _get_active_model(db, current_user.id)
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
    active = _get_active_model(db, current_user.id)
    if not active:
        return {"has_data": False, "segments": []}
    return {"has_data": True, **json.loads(active.segmentation_json)}


@router.get("/fairness/report")
def get_fairness_report(
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    active = _get_active_model(db, current_user.id)
    if not active:
        return {"has_data": False, "groups": []}
    return {"has_data": True, **json.loads(active.fairness_json)}


@router.post("/monitoring/drift", status_code=201)
def run_drift_check(
    payload: DriftCheckRequest,
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    ref_ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.reference_dataset_id, DatasetRecord.user_id == current_user.id)
    )
    inc_ds = db.scalar(
        select(DatasetRecord).where(DatasetRecord.id == payload.incoming_dataset_id, DatasetRecord.user_id == current_user.id)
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
    latest = db.scalar(
        select(MonitoringLogRecord)
        .where(MonitoringLogRecord.user_id == current_user.id)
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
    rows = db.scalars(
        select(InterventionRecord)
        .where(InterventionRecord.user_id == current_user.id)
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
    current_user: UserRecord = Depends(get_current_user),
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
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    rec = db.scalar(
        select(InterventionRecord).where(
            InterventionRecord.id == intervention_id,
            InterventionRecord.user_id == current_user.id,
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
    return {"id": rec.id, "review_status": rec.review_status, "outcome": rec.outcome}


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(30, ge=1, le=100),
    current_user: UserRecord = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    rows = db.scalars(
        select(AuditLogRecord)
        .where(AuditLogRecord.user_id == current_user.id)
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
