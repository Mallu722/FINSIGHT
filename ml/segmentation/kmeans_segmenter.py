"""K-Means behavioral customer segmentation with Silhouette evaluation and profiling."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.impute import SimpleImputer
from sklearn.metrics import silhouette_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ml.validation.validator import REQUIRED_FEATURE_COLUMNS


def _name_cluster_profile(profile: dict[str, float]) -> str:
    """Assign a descriptive label only after inspecting cluster centroid characteristics."""
    util = profile.get("RevolvingUtilizationOfUnsecuredLines", 0.0)
    debt = profile.get("DebtRatio", 0.0)
    late90 = profile.get("NumberOfTimes90DaysLate", 0.0)
    late30 = profile.get("NumberOfTime30-59DaysPastDueNotWorse", 0.0)

    if late90 >= 0.35 or late30 >= 0.75:
        return "Irregular Repayment Profile"
    if util >= 0.45:
        return "High Credit Utilization Profile"
    if debt >= 0.65:
        return "Higher Debt Burden Profile"
    return "Stable Repayment Profile"


def run_customer_segmentation(
    df: pd.DataFrame,
    model_out: Path | None = Path("artifacts/models/kmeans_segmenter.joblib"),
    report_out: Path | None = Path("artifacts/reports/segmentation_report.json"),
    seed: int = 42,
) -> dict[str, Any]:
    """Sweep k=2..5, select optimal K-Means by Silhouette score, profile & name segments."""
    X = df[REQUIRED_FEATURE_COLUMNS].copy()
    prep = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    X_scaled = prep.fit_transform(X)

    sweep: list[dict[str, Any]] = []
    best_k = 3
    best_sil = -1.0
    best_kmeans: KMeans | None = None

    for k in range(2, 6):
        km = KMeans(n_clusters=k, n_init=10, random_state=seed)
        labels = km.fit_predict(X_scaled)
        sil = float(silhouette_score(X_scaled, labels))
        sweep.append({"k": k, "inertia": round(float(km.inertia_), 2), "silhouette_score": round(sil, 4)})
        if sil > best_sil:
            best_sil = sil
            best_k = k
            best_kmeans = km

    assert best_kmeans is not None
    cluster_labels = best_kmeans.predict(X_scaled)
    df_profile = X.copy()
    df_profile["cluster_id"] = cluster_labels

    segments: list[dict[str, Any]] = []
    used_names: dict[str, int] = {}
    for cid in sorted(df_profile["cluster_id"].unique()):
        sub = df_profile[df_profile["cluster_id"] == cid]
        means = {col: round(float(sub[col].mean()), 4) for col in REQUIRED_FEATURE_COLUMNS}
        base_name = _name_cluster_profile(means)
        count = used_names.get(base_name, 0) + 1
        used_names[base_name] = count
        label = base_name if count == 1 else f"{base_name} ({count})"

        segments.append(
            {
                "segment_id": int(cid),
                "label": label,
                "customer_count": int(len(sub)),
                "share_pct": round(float(len(sub) / len(df_profile) * 100), 2),
                "feature_means": means,
            }
        )

    full_pipe = Pipeline(steps=[("prep", prep), ("kmeans", best_kmeans)])
    if model_out is not None:
        model_out.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump({"pipeline": full_pipe, "segments": segments}, model_out)

    report = {
        "optimal_k": best_k,
        "best_silhouette_score": round(best_sil, 4),
        "k_sweep": sweep,
        "segments": segments,
        "limitations": "Unsupervised clusters reflect feature similarity only and are not verified default labels.",
    }
    if report_out is not None:
        report_out.parent.mkdir(parents=True, exist_ok=True)
        report_out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
