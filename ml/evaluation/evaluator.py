"""Model evaluation metrics, probability calibration, and business-cost threshold tuning."""

from __future__ import annotations

from typing import Any
import numpy as np
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)


def compute_classification_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    threshold: float = 0.50,
) -> dict[str, Any]:
    """Compute comprehensive imbalanced classification and calibration metrics."""
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    specificity = float(tn / (tn + fp)) if (tn + fp) > 0 else 0.0

    roc_auc = float(roc_auc_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.0
    pr_auc = float(average_precision_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.0

    return {
        "threshold": round(float(threshold), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "specificity": round(specificity, 4),
        "roc_auc": round(roc_auc, 4),
        "pr_auc": round(pr_auc, 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def optimize_threshold_by_business_cost(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    cost_fn: float = 10.0,
    cost_fp: float = 1.0,
    cost_review: float = 0.5,
) -> dict[str, Any]:
    """Sweep thresholds to minimize illustrative expected business cost.

    Note: Costs are illustrative decision-support assumptions, not actual lender economics.
    """
    best_threshold = 0.50
    best_cost = float("inf")
    sweep: list[dict[str, Any]] = []

    for thr in np.linspace(0.10, 0.90, 17):
        y_pred = (y_prob >= thr).astype(int)
        tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
        expected_cost = float(fn * cost_fn + fp * cost_fp + (tp + fp) * cost_review)
        sweep.append(
            {
                "threshold": round(float(thr), 2),
                "expected_cost": round(expected_cost, 2),
                "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
                "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
            }
        )
        if expected_cost < best_cost:
            best_cost = expected_cost
            best_threshold = float(thr)

    return {
        "best_threshold": round(best_threshold, 2),
        "best_expected_cost": round(best_cost, 2),
        "assumptions": {
            "cost_fn": cost_fn,
            "cost_fp": cost_fp,
            "cost_review": cost_review,
            "note": "Illustrative assumptions only; not actual lender economics.",
        },
        "sweep": sweep,
    }
