"""Milestone 2 tests for validation, EDA summary, cleaning, and leakage-free preprocessing."""

from pathlib import Path
import numpy as np
import pytest

from ml.data.eda_runner import compute_eda_summary
from ml.preprocessing.pipeline import build_preprocessing_pipeline, clean_domain_anomalies
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS, load_dataset_safely, validate_dataframe
from tests.conftest import make_test_dataframe


def test_validate_valid_dataset_and_eda() -> None:
    df = make_test_dataframe(n_samples=60, seed=42)
    report = validate_dataframe(df, dataset_name="valid_test")
    assert report.passed is True
    assert report.errors == []

    eda = compute_eda_summary(df)
    assert eda["row_count"] == 60
    assert eda["has_target"] is True
    assert len(eda["summary_statistics"]) == len(REQUIRED_FEATURE_COLUMNS)


def test_validate_missing_target_and_features_fail() -> None:
    df = make_test_dataframe(n_samples=20, seed=42)
    rep_no_target = validate_dataframe(df.drop(columns=["SeriousDlqin2yrs"]), require_target=True)
    assert rep_no_target.passed is False

    rep_no_feat = validate_dataframe(df.drop(columns=["DebtRatio"]))
    assert rep_no_feat.passed is False


def test_validate_infinite_values_and_invalid_target_fail() -> None:
    df = make_test_dataframe(n_samples=20, seed=42)
    df.loc[0, "DebtRatio"] = np.inf
    df.loc[1, "SeriousDlqin2yrs"] = 9
    report = validate_dataframe(df)
    assert report.passed is False
    assert report.infinite_counts.get("DebtRatio") == 1


def test_load_empty_and_bad_extension_fail(tmp_path: Path) -> None:
    empty = tmp_path / "empty.csv"
    empty.write_text("", encoding="utf-8")
    with pytest.raises(ValueError, match="empty"):
        load_dataset_safely(empty)

    txt = tmp_path / "notes.txt"
    txt.write_text("abc", encoding="utf-8")
    with pytest.raises(ValueError, match="Unsupported"):
        load_dataset_safely(txt)


def test_preprocessing_pipeline_fit_train_only_no_leakage() -> None:
    df = make_test_dataframe(n_samples=80, seed=42)
    cleaned, logs = clean_domain_anomalies(df)
    assert len(logs) >= 1

    pipe = build_preprocessing_pipeline(REQUIRED_FEATURE_COLUMNS, scale_numeric=True)
    x_train = pipe.fit_transform(cleaned.iloc[:60][REQUIRED_FEATURE_COLUMNS])
    x_test = pipe.transform(cleaned.iloc[60:][REQUIRED_FEATURE_COLUMNS])
    assert not np.isnan(x_train).any()
    assert not np.isnan(x_test).any()
