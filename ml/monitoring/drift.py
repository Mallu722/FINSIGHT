"""PSI and Kolmogorov-Smirnov (KS) feature & prediction drift monitoring."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import ks_2samp

from ml.validation.validator import REQUIRED_FEATURE_COLUMNS


def compute_psi(expected: np.ndarray, actual: np.ndarray, bins: int = 10) -> float:
    """Compute Population Stability Index (PSI) between reference and incoming arrays."""
    expected = expected[~np.isnan(expected)]
    actual = actual[~np.isnan(actual)]
    if len(expected) == 0 or len(actual) == 0:
        return 0.0

    quantiles = np.linspace(0, 100, bins + 1)
    bin_edges = np.unique(np.percentile(expected, quantiles))
    if len(bin_edges) < 3:
        return 0.0

    exp_counts, _ = np.histogram(expected, bins=bin_edges)
    act_counts, _ = np.histogram(actual, bins=bin_edges)

    exp_pct = np.clip(exp_counts / len(expected), 1e-6, None)
    act_pct = np.clip(act_counts / len(actual), 1e-6, None)

    psi = float(np.sum((act_pct - exp_pct) * np.log(act_pct / exp_pct)))
    return round(psi, 4)


def run_drift_report(
    reference_df: pd.DataFrame,
    incoming_df: pd.DataFrame,
    psi_warning_threshold: float = 0.10,
    psi_alert_threshold: float = 0.25,
    report_out: Path | None = Path("artifacts/reports/drift_report.json"),
) -> dict[str, Any]:
    """Compare incoming feature distributions against reference training distribution."""
    feature_drifts: list[dict[str, Any]] = []
    alerts = 0

    for feat in REQUIRED_FEATURE_COLUMNS:
        ref_vals = reference_df[feat].to_numpy(dtype=float)
        inc_vals = incoming_df[feat].to_numpy(dtype=float)
        psi = compute_psi(ref_vals, inc_vals)

        ref_clean = ref_vals[~np.isnan(ref_vals)]
        inc_clean = inc_vals[~np.isnan(inc_vals)]
        ks_stat, ks_p = ks_2samp(ref_clean, inc_clean) if len(ref_clean) > 0 and len(inc_clean) > 0 else (0.0, 1.0)

        status = "stable"
        if psi >= psi_alert_threshold:
            status = "alert"
            alerts += 1
        elif psi >= psi_warning_threshold:
            status = "warning"

        feature_drifts.append(
            {
                "feature": feat,
                "psi": psi,
                "ks_statistic": round(float(ks_stat), 4),
                "ks_p_value": round(float(ks_p), 4),
                "status": status,
            }
        )

    report = {
        "reference_rows": int(len(reference_df)),
        "incoming_rows": int(len(incoming_df)),
        "psi_warning_threshold": psi_warning_threshold,
        "psi_alert_threshold": psi_alert_threshold,
        "alert_count": alerts,
        "feature_drifts": feature_drifts,
        "note": "Data drift measures input distribution shift and does not by itself prove model accuracy degradation.",
    }
    if report_out is not None:
        report_out.parent.mkdir(parents=True, exist_ok=True)
        report_out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
