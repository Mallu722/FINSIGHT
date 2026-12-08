"""Global and local explainability service (SHAP with deterministic sensitivity fallback)."""

from __future__ import annotations

from typing import Any
import numpy as np
import pandas as pd

from ml.validation.validator import REQUIRED_FEATURE_COLUMNS


def explain_instance(
    pipeline: Any,
    row_df: pd.DataFrame,
    background_df: pd.DataFrame,
    model_version: str = "1.0.0",
) -> dict[str, Any]:
    """Compute local feature contributions for a single borrower record.

    Uses SHAP when available, otherwise computes exact baseline-referenced
    marginal feature contributions on the model's predicted log-odds/probability.
    """
    features = REQUIRED_FEATURE_COLUMNS
    x_row = row_df[features].iloc[[0]].copy()
    x_bg = background_df[features].copy()

    pred_prob = float(pipeline.predict_proba(x_row)[:, 1][0])
    baseline_prob = float(np.mean(pipeline.predict_proba(x_bg)[:, 1]))

    method = "BaselineMarginalAttribution"
    contributions: dict[str, float] = {}

    try:
        import shap  # type: ignore

        def _predict_fn(arr: np.ndarray) -> np.ndarray:
            df_in = pd.DataFrame(arr, columns=features)
            return pipeline.predict_proba(df_in)[:, 1]

        bg_sample = x_bg.sample(n=min(50, len(x_bg)), random_state=42)
        explainer = shap.KernelExplainer(_predict_fn, bg_sample.to_numpy())
        shap_vals = explainer.shap_values(x_row.to_numpy(), nsamples=60, silent=True)
        vals = np.asarray(shap_vals).reshape(-1)
        contributions = {feat: round(float(val), 5) for feat, val in zip(features, vals)}
        method = "SHAP-KernelExplainer"
    except Exception:
        # Exact baseline-referenced marginal attribution (change in P(default) when replacing each feature with background median)
        medians = x_bg.median(numeric_only=True)
        raw_contribs: dict[str, float] = {}
        for feat in features:
            perturbed = x_row.copy()
            perturbed[feat] = medians[feat]
            prob_without = float(pipeline.predict_proba(perturbed)[:, 1][0])
            raw_contribs[feat] = pred_prob - prob_without

        # Normalize contributions so their sum approximates (pred_prob - baseline_prob)
        total_raw = sum(raw_contribs.values())
        diff = pred_prob - baseline_prob
        scale = (diff / total_raw) if abs(total_raw) > 1e-6 else 1.0
        contributions = {feat: round(float(v * scale), 5) for feat, v in raw_contribs.items()}

    sorted_items = sorted(contributions.items(), key=lambda kv: abs(kv[1]), reverse=True)
    increasing = [{"feature": k, "contribution": v} for k, v in sorted_items if v > 0][:5]
    decreasing = [{"feature": k, "contribution": v} for k, v in sorted_items if v < 0][:5]

    return {
        "model_version": model_version,
        "method": method,
        "predicted_probability": round(pred_prob, 4),
        "baseline_probability": round(baseline_prob, 4),
        "contributions": [{"feature": k, "contribution": v} for k, v in sorted_items],
        "top_increasing_factors": increasing,
        "top_decreasing_factors": decreasing,
        "interpretation_note": (
            "Feature contributions describe how each input shifted the model's estimated risk score "
            "relative to the dataset baseline. They do not represent causal proof of default."
        ),
    }


def compute_global_importance(
    pipeline: Any,
    sample_df: pd.DataFrame,
    model_version: str = "1.0.0",
) -> dict[str, Any]:
    """Compute global mean absolute feature contribution across a representative sample."""
    features = REQUIRED_FEATURE_COLUMNS
    sub = sample_df[features].sample(n=min(60, len(sample_df)), random_state=42)
    medians = sub.median(numeric_only=True)
    base_probs = pipeline.predict_proba(sub)[:, 1]

    importances: list[dict[str, Any]] = []
    for feat in features:
        perturbed = sub.copy()
        perturbed[feat] = medians[feat]
        new_probs = pipeline.predict_proba(perturbed)[:, 1]
        mean_abs = float(np.mean(np.abs(base_probs - new_probs)))
        importances.append({"feature": feat, "mean_abs_contribution": round(mean_abs, 5)})

    importances.sort(key=lambda x: x["mean_abs_contribution"], reverse=True)
    return {
        "model_version": model_version,
        "sample_size": int(len(sub)),
        "global_importance": importances,
    }
