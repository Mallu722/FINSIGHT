"""Exploratory Data Analysis (EDA) computations for uploaded datasets."""

from __future__ import annotations

from typing import Any
import numpy as np
import pandas as pd

from ml.validation.validator import REQUIRED_FEATURE_COLUMNS, TARGET_COLUMN


def compute_eda_summary(df: pd.DataFrame) -> dict[str, Any]:
    """Compute real statistical summaries, distributions, and correlations from a DataFrame."""
    numeric_cols = [c for c in REQUIRED_FEATURE_COLUMNS if c in df.columns and pd.api.types.is_numeric_dtype(df[c])]

    # Summary statistics
    desc = df[numeric_cols].describe().T[["count", "mean", "std", "min", "50%", "max"]].round(4)
    stats_table = [
        {
            "feature": col,
            "count": int(row["count"]),
            "mean": float(row["mean"]) if not pd.isna(row["mean"]) else 0.0,
            "std": float(row["std"]) if not pd.isna(row["std"]) else 0.0,
            "min": float(row["min"]) if not pd.isna(row["min"]) else 0.0,
            "median": float(row["50%"]) if not pd.isna(row["50%"]) else 0.0,
            "max": float(row["max"]) if not pd.isna(row["max"]) else 0.0,
        }
        for col, row in desc.iterrows()
    ]

    # Target distribution
    target_counts: list[dict[str, Any]] = []
    if TARGET_COLUMN in df.columns:
        vc = df[TARGET_COLUMN].dropna().astype(int).value_counts().sort_index()
        for k, v in vc.items():
            label = "Serious Delinquency (1)" if k == 1 else "No Delinquency (0)"
            target_counts.append({"label": label, "class_value": int(k), "count": int(v)})

    # Age distribution bins
    age_bins: list[dict[str, Any]] = []
    if "age" in df.columns:
        valid_ages = df["age"].dropna()
        valid_ages = valid_ages[(valid_ages >= 18) & (valid_ages <= 100)]
        if len(valid_ages) > 0:
            bins = pd.cut(valid_ages, bins=[18, 30, 40, 50, 60, 70, 100], include_lowest=True)
            vc_age = bins.value_counts().sort_index()
            for interval, cnt in vc_age.items():
                age_bins.append({"band": str(interval), "count": int(cnt)})

    # Delinquency rate by 90+ days late
    late90_rates: list[dict[str, Any]] = []
    if "NumberOfTimes90DaysLate" in df.columns and TARGET_COLUMN in df.columns:
        sub = df[["NumberOfTimes90DaysLate", TARGET_COLUMN]].dropna()
        sub = sub[sub["NumberOfTimes90DaysLate"] < 20]  # exclude sentinel codes 96/98 in chart
        grouped = sub.groupby("NumberOfTimes90DaysLate")[TARGET_COLUMN].agg(["count", "mean"]).reset_index()
        for _, r in grouped.head(8).iterrows():
            late90_rates.append(
                {
                    "times_90_late": int(r["NumberOfTimes90DaysLate"]),
                    "borrower_count": int(r["count"]),
                    "delinquency_rate_pct": round(float(r["mean"] * 100), 2),
                }
            )

    # Correlations with target
    target_correlations: list[dict[str, Any]] = []
    if TARGET_COLUMN in df.columns:
        corr_df = df[numeric_cols + [TARGET_COLUMN]].corr(numeric_only=True)[TARGET_COLUMN].drop(TARGET_COLUMN, errors="ignore")
        for feat, val in corr_df.items():
            if not pd.isna(val):
                target_correlations.append({"feature": str(feat), "correlation": round(float(val), 4)})
        target_correlations.sort(key=lambda x: abs(x["correlation"]), reverse=True)

    return {
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "has_target": TARGET_COLUMN in df.columns,
        "target_distribution": target_counts,
        "age_distribution": age_bins,
        "late_90_delinquency_rates": late90_rates,
        "target_correlations": target_correlations,
        "summary_statistics": stats_table,
    }
