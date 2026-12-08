"""Group-wise fairness audit across age bands with small-sample warnings."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.metrics import confusion_matrix, precision_score, recall_score


def run_fairness_audit(
    df: pd.DataFrame,
    y_true: np.ndarray,
    y_prob: np.ndarray,
    threshold: float = 0.50,
    report_out: Path | None = Path("artifacts/reports/fairness_report.json"),
) -> dict[str, Any]:
    """Evaluate group-wise precision, recall, FPR, FNR, and selection rate by age band."""
    y_pred = (y_prob >= threshold).astype(int)
    age_series = df["age"].fillna(df["age"].median())
    age_bands = pd.cut(
        age_series,
        bins=[0, 29, 49, 64, 150],
        labels=["Under 30", "30-49", "50-64", "65+"],
    )

    groups: list[dict[str, Any]] = []
    warnings: list[str] = []

    for band in ["Under 30", "30-49", "50-64", "65+"]:
        mask = (age_bands == band).to_numpy()
        n = int(mask.sum())
        if n == 0:
            continue
        if n < 30:
            warnings.append(f"Age band '{band}' has small sample size (n={n}); interpret metrics cautiously.")

        yt = y_true[mask]
        yp = y_pred[mask]
        tn, fp, fn, tp = confusion_matrix(yt, yp, labels=[0, 1]).ravel()
        fpr = float(fp / (fp + tn)) if (fp + tn) > 0 else 0.0
        fnr = float(fn / (fn + tp)) if (fn + tp) > 0 else 0.0
        sel_rate = float(yp.mean())

        groups.append(
            {
                "group": band,
                "sample_size": n,
                "positive_rate_actual": round(float(yt.mean()), 4),
                "selection_rate": round(sel_rate, 4),
                "precision": round(float(precision_score(yt, yp, zero_division=0)), 4),
                "recall": round(float(recall_score(yt, yp, zero_division=0)), 4),
                "false_positive_rate": round(fpr, 4),
                "false_negative_rate": round(fnr, 4),
            }
        )

    sel_rates = [g["selection_rate"] for g in groups]
    dp_diff = round(float(max(sel_rates) - min(sel_rates)), 4) if sel_rates else 0.0

    report = {
        "protected_attribute_evaluated": "age_band (audit only)",
        "threshold": threshold,
        "demographic_parity_difference": dp_diff,
        "groups": groups,
        "warnings": warnings,
        "limitations": (
            "Primary benchmark datasets lack full protected demographic attributes (e.g., gender, race). "
            "Age bands are audited strictly for disparity inspection and must not be used for automated exclusion."
        ),
    }
    if report_out is not None:
        report_out.parent.mkdir(parents=True, exist_ok=True)
        report_out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
