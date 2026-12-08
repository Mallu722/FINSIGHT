"""Point-in-time valid feature engineering transformer and 7-point feature registry."""

from __future__ import annotations

from typing import Any
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

ENGINEERED_FEATURE_NAMES = [
    "total_past_due_count",
    "severe_delinquency_ratio",
    "estimated_monthly_debt",
    "income_per_dependent",
    "utilization_debt_interaction",
]

FEATURE_REGISTRY: list[dict[str, Any]] = [
    {
        "name": "total_past_due_count",
        "formula": "30_59_days_late + 60_89_days_late + 90_plus_days_late",
        "source_columns": [
            "NumberOfTime30-59DaysPastDueNotWorse",
            "NumberOfTime60-89DaysPastDueNotWorse",
            "NumberOfTimes90DaysLate",
        ],
        "business_interpretation": "Cumulative frequency of historical payment delays across all severity buckets.",
        "missing_value_handling": "Missing components treated as 0 only after sentinel cleaning; numeric imputer handles remaining NaNs.",
        "prediction_time_availability": "Available at scoring time from historical bureau/repayment summary.",
        "leakage_assessment": "Low risk; uses strictly historical past-due counts prior to observation cutoff.",
    },
    {
        "name": "severe_delinquency_ratio",
        "formula": "NumberOfTimes90DaysLate / (total_past_due_count + 1.0)",
        "source_columns": [
            "NumberOfTimes90DaysLate",
            "NumberOfTime30-59DaysPastDueNotWorse",
            "NumberOfTime60-89DaysPastDueNotWorse",
        ],
        "business_interpretation": "Proportion of past-due events that escalated to 90+ days severe delinquency.",
        "missing_value_handling": "Denominator smoothed with +1.0 to prevent division by zero.",
        "prediction_time_availability": "Available at scoring time.",
        "leakage_assessment": "Low risk; derived from historical delinquency counts.",
    },
    {
        "name": "estimated_monthly_debt",
        "formula": "DebtRatio * MonthlyIncome",
        "source_columns": ["DebtRatio", "MonthlyIncome"],
        "business_interpretation": "Approximate monthly debt obligation in currency units.",
        "missing_value_handling": "Produces NaN when MonthlyIncome is missing, subsequently imputed by median imputer.",
        "prediction_time_availability": "Available at scoring time.",
        "leakage_assessment": "Low risk; derived from point-in-time income and debt ratio.",
    },
    {
        "name": "income_per_dependent",
        "formula": "MonthlyIncome / (NumberOfDependents + 1.0)",
        "source_columns": ["MonthlyIncome", "NumberOfDependents"],
        "business_interpretation": "Estimated monthly income available per household member (borrower + dependents).",
        "missing_value_handling": "Missing dependents treated as 0 in denominator; missing income remains NaN for median imputation.",
        "prediction_time_availability": "Available at scoring time.",
        "leakage_assessment": "Low risk; uses static demographic/income attributes.",
    },
    {
        "name": "utilization_debt_interaction",
        "formula": "RevolvingUtilizationOfUnsecuredLines * DebtRatio",
        "source_columns": ["RevolvingUtilizationOfUnsecuredLines", "DebtRatio"],
        "business_interpretation": "Compounded liquidity stress indicator combining high revolving credit usage with high debt burden.",
        "missing_value_handling": "Handled by downstream median imputer if either source is missing.",
        "prediction_time_availability": "Available at scoring time.",
        "leakage_assessment": "Low risk; uses point-in-time credit utilization and debt ratio.",
    },
]


class FeatureEngineer(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer adding point-in-time credit risk features."""

    def fit(self, X: pd.DataFrame, y: Any = None) -> "FeatureEngineer":
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy()
        late_30 = df["NumberOfTime30-59DaysPastDueNotWorse"].fillna(0)
        late_60 = df["NumberOfTime60-89DaysPastDueNotWorse"].fillna(0)
        late_90 = df["NumberOfTimes90DaysLate"].fillna(0)

        total_past_due = late_30 + late_60 + late_90
        df["total_past_due_count"] = total_past_due
        df["severe_delinquency_ratio"] = late_90 / (total_past_due + 1.0)
        df["estimated_monthly_debt"] = df["DebtRatio"] * df["MonthlyIncome"]
        df["income_per_dependent"] = df["MonthlyIncome"] / (df["NumberOfDependents"].fillna(0) + 1.0)
        df["utilization_debt_interaction"] = (
            df["RevolvingUtilizationOfUnsecuredLines"] * df["DebtRatio"]
        )
        return df
