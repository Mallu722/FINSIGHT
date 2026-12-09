"""End-to-end ML benchmarking, SMOTE comparison, hyperparameter tuning, and calibration."""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from sklearn.calibration import CalibratedClassifierCV
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

from ml.evaluation.evaluator import (
    compute_classification_metrics,
    compute_curve_points,
    optimize_threshold_by_business_cost,
)
from ml.features.feature_engineering import ENGINEERED_FEATURE_NAMES, FeatureEngineer
from ml.preprocessing.pipeline import build_preprocessing_pipeline, clean_domain_anomalies
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS, TARGET_COLUMN, validate_file


def _build_full_pipeline(estimator: Any, scale_numeric: bool = True, use_smote: bool = False, seed: int = 42) -> Any:
    """Build a leakage-free pipeline: FeatureEngineer -> ColumnTransformer -> [SMOTE] -> Estimator."""
    all_features = REQUIRED_FEATURE_COLUMNS + ENGINEERED_FEATURE_NAMES
    preprocessor = build_preprocessing_pipeline(numeric_features=all_features, scale_numeric=scale_numeric)

    if use_smote:
        return ImbPipeline(
            steps=[
                ("features", FeatureEngineer()),
                ("prep", preprocessor),
                ("smote", SMOTE(random_state=seed)),
                ("model", estimator),
            ]
        )
    return Pipeline(
        steps=[
            ("features", FeatureEngineer()),
            ("prep", preprocessor),
            ("model", estimator),
        ]
    )


def run_training_benchmark(
    input_path: Path,
    model_out: Path = Path("artifacts/models/champion_pipeline.joblib"),
    report_out: Path | None = Path("artifacts/reports/model_evaluation.json"),
    model_version: str = "1.0.0",
    cost_fn: float = 10.0,
    cost_fp: float = 1.0,
    cost_review: float = 0.5,
    seed: int = 42,
) -> dict[str, Any]:
    """Run stratified split, multi-model benchmarking, tuning, calibration, and holdout eval."""
    df, val_report = validate_file(input_path, require_target=True)
    if not val_report.passed:
        raise ValueError(f"Dataset validation failed: {val_report.errors}")

    cleaned_df, cleaning_logs = clean_domain_anomalies(df)
    # Drop rows with missing target only (logged explicitly)
    if cleaned_df[TARGET_COLUMN].isna().any():
        n_miss_y = int(cleaned_df[TARGET_COLUMN].isna().sum())
        cleaned_df = cleaned_df.dropna(subset=[TARGET_COLUMN])
        cleaning_logs.append(f"Excluded {n_miss_y} row(s) with missing target '{TARGET_COLUMN}'.")

    X = cleaned_df[REQUIRED_FEATURE_COLUMNS].copy()
    y = cleaned_df[TARGET_COLUMN].astype(int).to_numpy()

    # 60% Train / 20% Validation / 20% Untouched Holdout Test
    X_train_val, X_test, y_train_val, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=seed
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_val, y_train_val, test_size=0.25, stratify=y_train_val, random_state=seed
    )

    candidates: dict[str, tuple[Any, bool, bool]] = {
        "dummy_most_frequent": (DummyClassifier(strategy="most_frequent"), False, False),
        "logistic_regression": (LogisticRegression(max_iter=1000, class_weight="balanced", random_state=seed), True, False),
        "logistic_regression_smote": (LogisticRegression(max_iter=1000, random_state=seed), True, True),
        "decision_tree": (DecisionTreeClassifier(max_depth=5, class_weight="balanced", random_state=seed), False, False),
        "random_forest": (RandomForestClassifier(n_estimators=120, max_depth=8, class_weight="balanced", random_state=seed, n_jobs=1), False, False),
        "hist_gradient_boosting": (HistGradientBoostingClassifier(max_iter=120, learning_rate=0.05, random_state=seed), False, False),
    }

    # Add XGBoost if installed in environment
    try:
        from xgboost import XGBClassifier  # type: ignore

        candidates["xgboost"] = (
            XGBClassifier(
                n_estimators=120,
                max_depth=4,
                learning_rate=0.05,
                eval_metric="logloss",
                random_state=seed,
            ),
            False,
            False,
        )
    except ImportError:
        pass

    benchmark_results: list[dict[str, Any]] = []
    fitted_pipelines: dict[str, Any] = {}

    for name, (est, scale_num, use_smote) in candidates.items():
        pipe = _build_full_pipeline(est, scale_numeric=scale_num, use_smote=use_smote, seed=seed)
        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        train_sec = round(time.perf_counter() - t0, 4)

        val_probs = pipe.predict_proba(X_val)[:, 1]
        metrics = compute_classification_metrics(y_val, val_probs, threshold=0.50)
        curves = compute_curve_points(y_val, val_probs)
        benchmark_results.append(
            {
                "model_name": name,
                "use_smote": use_smote,
                "train_seconds": train_sec,
                "validation_metrics": metrics,
                "curves": curves,
            }
        )
        fitted_pipelines[name] = pipe

    # Select best non-dummy model by PR-AUC (key for imbalanced credit risk) then ROC-AUC
    real_models = [r for r in benchmark_results if r["model_name"] != "dummy_most_frequent"]
    best_entry = max(
        real_models,
        key=lambda r: (r["validation_metrics"]["pr_auc"], r["validation_metrics"]["roc_auc"]),
    )
    best_name = best_entry["model_name"]
    best_pipe = fitted_pipelines[best_name]

    # Hyperparameter tuning if Random Forest or HistGradientBoosting won
    if best_name == "random_forest":
        cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=seed)
        search = RandomizedSearchCV(
            best_pipe,
            param_distributions={
                "model__n_estimators": [100, 150, 200],
                "model__max_depth": [5, 8, 12],
                "model__min_samples_leaf": [2, 5, 10],
            },
            n_iter=4,
            scoring="average_precision",
            cv=cv,
            random_state=seed,
            n_jobs=1,
        )
        search.fit(X_train, y_train)
        best_pipe = search.best_estimator_

    # Probability Calibration comparison on validation set
    raw_val_probs = best_pipe.predict_proba(X_val)[:, 1]
    raw_brier = compute_classification_metrics(y_val, raw_val_probs)["brier_score"]

    cal_sigmoid = CalibratedClassifierCV(FrozenEstimator(best_pipe), method="sigmoid")
    cal_sigmoid.fit(X_val, y_val)
    sig_brier = compute_classification_metrics(y_val, cal_sigmoid.predict_proba(X_val)[:, 1])["brier_score"]

    cal_isotonic = CalibratedClassifierCV(FrozenEstimator(best_pipe), method="isotonic")
    cal_isotonic.fit(X_val, y_val)
    iso_brier = compute_classification_metrics(y_val, cal_isotonic.predict_proba(X_val)[:, 1])["brier_score"]

    calibration_summary = {
        "raw_brier": raw_brier,
        "sigmoid_brier": sig_brier,
        "isotonic_brier": iso_brier,
    }
    if sig_brier <= raw_brier and sig_brier <= iso_brier:
        final_model = cal_sigmoid
        calibration_method = "sigmoid"
    elif iso_brier < raw_brier:
        final_model = cal_isotonic
        calibration_method = "isotonic"
    else:
        final_model = best_pipe
        calibration_method = "none"

    # Threshold optimization on validation probabilities
    final_val_probs = final_model.predict_proba(X_val)[:, 1]
    threshold_analysis = optimize_threshold_by_business_cost(
        y_val,
        final_val_probs,
        cost_fn=cost_fn,
        cost_fp=cost_fp,
        cost_review=cost_review,
    )
    chosen_threshold = threshold_analysis["best_threshold"]

    # Final evaluation ONCE on untouched holdout test set
    test_probs = final_model.predict_proba(X_test)[:, 1]
    holdout_metrics = compute_classification_metrics(y_test, test_probs, threshold=chosen_threshold)
    holdout_curves = compute_curve_points(y_test, test_probs)
    holdout_metrics["curves"] = holdout_curves

    model_out.parent.mkdir(parents=True, exist_ok=True)

    artifact_payload = {
        "model_version": model_version,
        "champion_algorithm": best_name,
        "calibration_method": calibration_method,
        "chosen_threshold": chosen_threshold,
        "feature_columns": REQUIRED_FEATURE_COLUMNS,
        "pipeline": final_model,
        "uncalibrated_pipeline": best_pipe,
        "dataset_sha256": val_report.sha256,
    }
    joblib.dump(artifact_payload, model_out)

    evaluation_report = {
        "model_version": model_version,
        "dataset_path": str(input_path),
        "dataset_sha256": val_report.sha256,
        "cleaning_logs": cleaning_logs,
        "split_sizes": {"train": len(X_train), "validation": len(X_val), "holdout_test": len(X_test)},
        "benchmark_results": benchmark_results,
        "champion_algorithm": best_name,
        "calibration_method": calibration_method,
        "calibration_summary": calibration_summary,
        "threshold_analysis": threshold_analysis,
        "holdout_test_metrics": holdout_metrics,
        "model_artifact_path": str(model_out),
    }
    if report_out is not None:
        report_out.parent.mkdir(parents=True, exist_ok=True)
        report_out.write_text(json.dumps(evaluation_report, indent=2), encoding="utf-8")
    return evaluation_report


def main() -> None:
    parser = argparse.ArgumentParser(description="Train and benchmark FinSight AI credit risk models.")
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("data/synthetic/synthetic_customers_sample.csv"),
        help="Input CSV path.",
    )
    args = parser.parse_args()
    report = run_training_benchmark(args.input)
    print(f"Champion: {report['champion_algorithm']} | Calibration: {report['calibration_method']}")
    print(f"Holdout Test Metrics: {json.dumps(report['holdout_test_metrics'], indent=2)}")


if __name__ == "__main__":
    main()
