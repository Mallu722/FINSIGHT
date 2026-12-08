"""Milestone 3 & 4 tests for feature engineering, benchmarking, calibration, and reload."""

from pathlib import Path
import joblib
import numpy as np

from ml.features.feature_engineering import ENGINEERED_FEATURE_NAMES, FEATURE_REGISTRY, FeatureEngineer
from ml.training.train_pipeline import run_training_benchmark
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS
from tests.conftest import make_test_dataframe


def test_feature_registry_has_7_fields() -> None:
    required_keys = {
        "name",
        "formula",
        "source_columns",
        "business_interpretation",
        "missing_value_handling",
        "prediction_time_availability",
        "leakage_assessment",
    }
    assert len(FEATURE_REGISTRY) == len(ENGINEERED_FEATURE_NAMES)
    for item in FEATURE_REGISTRY:
        assert required_keys.issubset(item.keys())


def test_training_benchmark_and_reload(tmp_path: Path) -> None:
    df = make_test_dataframe(n_samples=300, seed=42)
    csv_path = tmp_path / "train.csv"
    df.to_csv(csv_path, index=False)

    model_path = tmp_path / "champion.joblib"
    report = run_training_benchmark(csv_path, model_out=model_path, report_out=None, seed=42)
    assert model_path.exists()
    assert report["split_sizes"] == {"train": 180, "validation": 60, "holdout_test": 60}
    assert 0.0 <= report["holdout_test_metrics"]["roc_auc"] <= 1.0

    loaded = joblib.load(model_path)
    probs = loaded["pipeline"].predict_proba(df.iloc[:5][REQUIRED_FEATURE_COLUMNS])[:, 1]
    assert np.all((probs >= 0.0) & (probs <= 1.0))
