"""Shared pytest test fixtures (ephemeral in-memory/tmp_path only, zero workspace dummy files)."""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd


def make_test_dataframe(n_samples: int = 240, seed: int = 42, include_missing: bool = True) -> pd.DataFrame:
    """Create an ephemeral tabular DataFrame strictly for isolated automated tests."""
    rng = np.random.default_rng(seed)
    customer_ids = [f"TEST_ROW_{i:05d}" for i in range(1, n_samples + 1)]
    age = rng.integers(21, 78, size=n_samples).astype(float)
    monthly_income = np.round(rng.lognormal(mean=10.6, sigma=0.55, size=n_samples), 2)
    revolving_util = np.round(np.clip(rng.beta(1.8, 4.5, size=n_samples) * 1.2, 0.0, 1.5), 4)
    debt_ratio = np.round(np.clip(rng.gamma(shape=2.0, scale=0.22, size=n_samples), 0.0, 2.5), 4)
    open_lines = rng.integers(1, 18, size=n_samples)
    real_estate_loans = rng.integers(0, 4, size=n_samples)
    dependents = rng.choice([0.0, 1.0, 2.0, 3.0], size=n_samples, p=[0.45, 0.25, 0.20, 0.10])
    late_30_59 = rng.choice([0, 1, 2, 3], size=n_samples, p=[0.82, 0.11, 0.05, 0.02])
    late_60_89 = rng.choice([0, 1, 2], size=n_samples, p=[0.91, 0.06, 0.03])
    late_90_plus = rng.choice([0, 1, 2], size=n_samples, p=[0.92, 0.05, 0.03])

    logit = -2.8 + 1.6 * revolving_util + 0.9 * debt_ratio + 0.8 * late_30_59 + 1.1 * late_60_89 + 1.5 * late_90_plus
    probs = 1.0 / (1.0 + np.exp(-logit))
    target = (rng.random(n_samples) < probs).astype(int)

    df = pd.DataFrame(
        {
            "customer_id": customer_ids,
            "SeriousDlqin2yrs": target,
            "RevolvingUtilizationOfUnsecuredLines": revolving_util,
            "age": age,
            "NumberOfTime30-59DaysPastDueNotWorse": late_30_59,
            "DebtRatio": debt_ratio,
            "MonthlyIncome": monthly_income,
            "NumberOfOpenCreditLinesAndLoans": open_lines,
            "NumberOfTimes90DaysLate": late_90_plus,
            "NumberRealEstateLoansOrLines": real_estate_loans,
            "NumberOfTime60-89DaysPastDueNotWorse": late_60_89,
            "NumberOfDependents": dependents,
        }
    )
    if include_missing and n_samples >= 20:
        df.loc[rng.choice(n_samples, size=max(1, n_samples // 10), replace=False), "MonthlyIncome"] = np.nan
        df.loc[rng.choice(n_samples, size=max(1, n_samples // 20), replace=False), "NumberOfDependents"] = np.nan
    return df
