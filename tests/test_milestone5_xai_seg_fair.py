"""Milestone 5 tests for explainability, K-Means segmentation, fairness, and drift monitoring."""

from pathlib import Path
import joblib

from ml.explainability.shap_explainer import compute_global_importance, explain_instance
from ml.fairness.fairness_audit import run_fairness_audit
from ml.monitoring.drift import run_drift_report
from ml.segmentation.kmeans_segmenter import run_customer_segmentation
from ml.training.train_pipeline import run_training_benchmark
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS, TARGET_COLUMN
from tests.conftest import make_test_dataframe


def test_milestone5_xai_segmentation_fairness_and_drift(tmp_path: Path) -> None:
    df = make_test_dataframe(n_samples=240, seed=42)
    csv_path = tmp_path / "train.csv"
    df.to_csv(csv_path, index=False)

    model_path = tmp_path / "champion.joblib"
    run_training_benchmark(csv_path, model_out=model_path, report_out=None, seed=42)
    loaded = joblib.load(model_path)
    pipe = loaded["pipeline"]

    local_exp = explain_instance(pipe, df.iloc[[0]], df, model_version=loaded["model_version"])
    assert 0.0 <= local_exp["predicted_probability"] <= 1.0
    assert len(local_exp["contributions"]) == len(REQUIRED_FEATURE_COLUMNS)

    global_exp = compute_global_importance(pipe, df, model_version=loaded["model_version"])
    assert len(global_exp["global_importance"]) == len(REQUIRED_FEATURE_COLUMNS)

    seg_report = run_customer_segmentation(df, model_out=tmp_path / "kmeans.joblib", report_out=None)
    assert 2 <= seg_report["optimal_k"] <= 5

    probs = pipe.predict_proba(df[REQUIRED_FEATURE_COLUMNS])[:, 1]
    fair_report = run_fairness_audit(df, df[TARGET_COLUMN].to_numpy(), probs, report_out=None)
    assert len(fair_report["groups"]) >= 1

    drift_report = run_drift_report(df.iloc[:120], df.iloc[120:], report_out=None)
    assert len(drift_report["feature_drifts"]) == len(REQUIRED_FEATURE_COLUMNS)
