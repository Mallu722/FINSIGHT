"""Leakage-free preprocessing pipelines and logged domain cleaning."""

from __future__ import annotations

from typing import Sequence
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler

IDENTIFIER_COLUMNS = {"customer_id", "Unnamed: 0"}
TARGET_COLUMN = "SeriousDlqin2yrs"


def clean_domain_anomalies(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    """Apply transparent, non-destructive domain cleaning and return an audit log.

    Never silently drops rows; logs every transformation applied.
    """
    cleaned = df.copy()
    logs: list[str] = []

    # Replace +/- inf with NaN so imputer handles them cleanly
    numeric_cols = cleaned.select_dtypes(include=[np.number]).columns
    inf_total = int(np.isinf(cleaned[numeric_cols].to_numpy(dtype=float, na_value=np.nan)).sum())
    if inf_total > 0:
        cleaned[numeric_cols] = cleaned[numeric_cols].replace([np.inf, -np.inf], np.nan)
        logs.append(f"Replaced {inf_total} infinite numeric value(s) with NaN for imputation.")

    # Cap impossible ages (< 18 or > 100) to NaN for median imputation
    if "age" in cleaned.columns:
        invalid_age_mask = (cleaned["age"] < 18) | (cleaned["age"] > 100)
        n_invalid_age = int(invalid_age_mask.sum())
        if n_invalid_age > 0:
            cleaned.loc[invalid_age_mask, "age"] = np.nan
            logs.append(f"Marked {n_invalid_age} out-of-range age value(s) (<18 or >100) as NaN.")

    # Sentinel codes 96/98 in Give Me Some Credit delinquency counts
    past_due_cols = [
        "NumberOfTime30-59DaysPastDueNotWorse",
        "NumberOfTime60-89DaysPastDueNotWorse",
        "NumberOfTimes90DaysLate",
    ]
    for col in past_due_cols:
        if col in cleaned.columns:
            sentinel_mask = cleaned[col].isin([96, 98])
            n_sentinel = int(sentinel_mask.sum())
            if n_sentinel > 0:
                cleaned.loc[sentinel_mask, col] = np.nan
                logs.append(f"Replaced {n_sentinel} sentinel code(s) (96/98) in '{col}' with NaN.")

    if not logs:
        logs.append("No domain anomalies required modification.")

    return cleaned, logs


def build_preprocessing_pipeline(
    numeric_features: Sequence[str],
    categorical_features: Sequence[str] = (),
    scale_numeric: bool = True,
) -> ColumnTransformer:
    """Create a Scikit-learn ColumnTransformer fitted strictly on training data."""
    num_steps: list[tuple[str, object]] = [
        ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
    ]
    if scale_numeric:
        num_steps.append(("scaler", RobustScaler()))

    numeric_pipeline = Pipeline(steps=num_steps)

    transformers: list[tuple[str, object, list[str]]] = [
        ("num", numeric_pipeline, list(numeric_features)),
    ]

    if categorical_features:
        categorical_pipeline = Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
            ]
        )
        transformers.append(("cat", categorical_pipeline, list(categorical_features)))

    return ColumnTransformer(transformers=transformers, remainder="drop")
