"""Reusable data ingestion, schema validation, and data quality profiling engine."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
import numpy as np
import pandas as pd

from ml.data.dataset_inspector import compute_sha256

REQUIRED_FEATURE_COLUMNS = [
    "RevolvingUtilizationOfUnsecuredLines",
    "age",
    "NumberOfTime30-59DaysPastDueNotWorse",
    "DebtRatio",
    "MonthlyIncome",
    "NumberOfOpenCreditLinesAndLoans",
    "NumberOfTimes90DaysLate",
    "NumberRealEstateLoansOrLines",
    "NumberOfTime60-89DaysPastDueNotWorse",
    "NumberOfDependents",
]

TARGET_COLUMN = "SeriousDlqin2yrs"
ALLOWED_EXTENSIONS = {".csv", ".xlsx"}


@dataclass
class ValidationReport:
    """Structured validation and data quality report."""

    passed: bool
    dataset_name: str
    row_count: int
    column_count: int
    sha256: str | None = None
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    missing_counts: dict[str, int] = field(default_factory=dict)
    duplicate_rows: int = 0
    duplicate_ids: int = 0
    infinite_counts: dict[str, int] = field(default_factory=dict)
    outlier_counts_iqr: dict[str, int] = field(default_factory=dict)
    constant_columns: list[str] = field(default_factory=list)
    target_distribution: dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "passed": self.passed,
            "dataset_name": self.dataset_name,
            "row_count": self.row_count,
            "column_count": self.column_count,
            "sha256": self.sha256,
            "errors": self.errors,
            "warnings": self.warnings,
            "missing_counts": self.missing_counts,
            "duplicate_rows": self.duplicate_rows,
            "duplicate_ids": self.duplicate_ids,
            "infinite_counts": self.infinite_counts,
            "outlier_counts_iqr": self.outlier_counts_iqr,
            "constant_columns": self.constant_columns,
            "target_distribution": self.target_distribution,
        }


def load_dataset_safely(file_path: Path, max_size_mb: float = 50.0) -> pd.DataFrame:
    """Safely load CSV or Excel file with extension, size, and emptiness checks."""
    if not file_path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file extension '{suffix}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}")

    size_mb = file_path.stat().st_size / (1024 * 1024)
    if size_mb > max_size_mb:
        raise ValueError(f"File size ({size_mb:.2f} MB) exceeds limit ({max_size_mb:.2f} MB).")

    if file_path.stat().st_size == 0:
        raise ValueError("Uploaded file is empty (0 bytes).")

    try:
        if suffix == ".csv":
            df = pd.read_csv(file_path)
        else:
            df = pd.read_excel(file_path)
    except Exception as exc:
        raise ValueError(f"Failed to parse {suffix} file: {exc}") from exc

    if df.empty or len(df.columns) == 0:
        raise ValueError("Dataset contains 0 rows or 0 columns.")

    return df


def validate_dataframe(
    df: pd.DataFrame,
    dataset_name: str = "uploaded_dataset",
    require_target: bool = True,
    sha256: str | None = None,
) -> ValidationReport:
    """Run schema, type, bounds, duplicate, infinite, and outlier checks."""
    errors: list[str] = []
    warnings: list[str] = []

    missing_features = [c for c in REQUIRED_FEATURE_COLUMNS if c not in df.columns]
    if missing_features:
        errors.append(f"Missing required feature columns: {missing_features}")

    if require_target and TARGET_COLUMN not in df.columns:
        errors.append(f"Missing required target column: '{TARGET_COLUMN}'")

    extra_cols = [
        c for c in df.columns
        if c not in REQUIRED_FEATURE_COLUMNS and c not in {TARGET_COLUMN, "customer_id", "Unnamed: 0"}
    ]
    if extra_cols:
        warnings.append(f"Unexpected extra columns present (ignored during inference): {extra_cols}")

    missing_counts = {col: int(cnt) for col, cnt in df.isna().sum().items()}
    for col, cnt in missing_counts.items():
        if cnt > 0:
            warnings.append(f"Column '{col}' has {cnt} missing values ({cnt / len(df) * 100:.2f}%).")

    duplicate_rows = int(df.duplicated().sum())
    if duplicate_rows > 0:
        warnings.append(f"Detected {duplicate_rows} exact duplicate rows.")

    duplicate_ids = 0
    if "customer_id" in df.columns:
        duplicate_ids = int(df["customer_id"].duplicated().sum())
        if duplicate_ids > 0:
            errors.append(f"Detected {duplicate_ids} duplicate 'customer_id' values.")

    # Numeric type & infinity checks
    infinite_counts: dict[str, int] = {}
    outlier_counts_iqr: dict[str, int] = {}
    for col in REQUIRED_FEATURE_COLUMNS:
        if col not in df.columns:
            continue
        if not pd.api.types.is_numeric_dtype(df[col]):
            errors.append(f"Feature '{col}' must be numeric, found dtype '{df[col].dtype}'.")
            continue

        inf_cnt = int(np.isinf(df[col].to_numpy(dtype=float, na_value=np.nan)).sum())
        if inf_cnt > 0:
            infinite_counts[col] = inf_cnt
            errors.append(f"Feature '{col}' contains {inf_cnt} infinite value(s).")

        series = df[col].dropna()
        if len(series) > 4:
            q1, q3 = series.quantile(0.25), series.quantile(0.75)
            iqr = q3 - q1
            if iqr > 0:
                lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
                outliers = int(((series < lower) | (series > upper)).sum())
                if outliers > 0:
                    outlier_counts_iqr[col] = outliers

    # Domain bounds checks
    if "age" in df.columns and pd.api.types.is_numeric_dtype(df["age"]):
        invalid_ages = int(((df["age"] < 18) | (df["age"] > 120)).sum())
        if invalid_ages > 0:
            warnings.append(f"Detected {invalid_ages} record(s) with age outside [18, 120].")

    if "MonthlyIncome" in df.columns and pd.api.types.is_numeric_dtype(df["MonthlyIncome"]):
        neg_income = int((df["MonthlyIncome"] < 0).sum())
        if neg_income > 0:
            errors.append(f"Detected {neg_income} record(s) with negative MonthlyIncome.")

    # Target checks
    target_dist: dict[str, int] = {}
    if TARGET_COLUMN in df.columns:
        non_null_target = df[TARGET_COLUMN].dropna()
        unique_vals = set(non_null_target.unique().tolist())
        if not unique_vals.issubset({0, 1, 0.0, 1.0}):
            errors.append(f"Target '{TARGET_COLUMN}' contains invalid classes: {sorted(map(str, unique_vals))}")
        else:
            target_dist = {str(int(k)): int(v) for k, v in non_null_target.value_counts().items()}

    # Constant columns
    constant_columns = [
        col for col in df.columns
        if col not in {"customer_id", "Unnamed: 0"} and df[col].nunique(dropna=True) <= 1
    ]
    if constant_columns:
        warnings.append(f"Constant (zero-variance) columns detected: {constant_columns}")

    return ValidationReport(
        passed=len(errors) == 0,
        dataset_name=dataset_name,
        row_count=int(len(df)),
        column_count=int(len(df.columns)),
        sha256=sha256,
        errors=errors,
        warnings=warnings,
        missing_counts=missing_counts,
        duplicate_rows=duplicate_rows,
        duplicate_ids=duplicate_ids,
        infinite_counts=infinite_counts,
        outlier_counts_iqr=outlier_counts_iqr,
        constant_columns=constant_columns,
        target_distribution=target_dist,
    )


def validate_file(
    file_path: Path,
    dataset_name: str | None = None,
    require_target: bool = True,
    max_size_mb: float = 50.0,
) -> tuple[pd.DataFrame, ValidationReport]:
    """Load file safely and run full validation."""
    df = load_dataset_safely(file_path, max_size_mb=max_size_mb)
    sha = compute_sha256(file_path)
    report = validate_dataframe(
        df,
        dataset_name=dataset_name or file_path.stem,
        require_target=require_target,
        sha256=sha,
    )
    return df, report
