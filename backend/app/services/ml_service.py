"""Stateless ML inference & explanation service loading user-trained artifacts from DB paths."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from backend.app.core.config import settings
from ml.explainability.shap_explainer import explain_instance
from ml.validation.validator import REQUIRED_FEATURE_COLUMNS


class MLService:
    """Loads user-specific model & segmenter artifacts on demand with LRU-style path caching."""

    def __init__(self) -> None:
        self._cache: dict[str, dict[str, Any]] = {}

    def _load_joblib(self, path_str: str) -> dict[str, Any]:
        path = Path(path_str)
        if not path.exists():
            raise FileNotFoundError(f"Model artifact not found on disk: {path}")
        if path_str not in self._cache:
            self._cache[path_str] = joblib.load(path)
        return self._cache[path_str]

    def classify_risk_band(self, prob: float) -> str:
        if prob < settings.risk_low_max:
            return "Low"
        if prob < settings.risk_medium_max:
            return "Medium"
        return "High"

    def extract_early_warnings(self, features: dict[str, Any]) -> list[str]:
        warnings: list[str] = []
        if float(features.get("RevolvingUtilizationOfUnsecuredLines", 0) or 0) >= 0.70:
            warnings.append("High revolving credit utilization (>= 70%)")
        if float(features.get("DebtRatio", 0) or 0) >= 0.50:
            warnings.append("Elevated debt-to-income ratio (>= 0.50)")
        if float(features.get("NumberOfTimes90DaysLate", 0) or 0) >= 1:
            warnings.append("Historical 90+ days past-due delinquency recorded")
        if float(features.get("NumberOfTime30-59DaysPastDueNotWorse", 0) or 0) >= 2:
            warnings.append("Repeated 30-59 days past-due delays (>= 2)")
        return warnings

    def predict(
        self,
        artifact_path: str,
        segmenter_path: str | None,
        features: dict[str, Any],
    ) -> dict[str, Any]:
        payload = self._load_joblib(artifact_path)
        row = {col: features.get(col) for col in REQUIRED_FEATURE_COLUMNS}
        df_row = pd.DataFrame([row])
        prob = float(payload["pipeline"].predict_proba(df_row)[:, 1][0])

        segment_label = None
        if segmenter_path and Path(segmenter_path).exists():
            seg_payload = self._load_joblib(segmenter_path)
            cid = int(seg_payload["pipeline"].predict(df_row[REQUIRED_FEATURE_COLUMNS])[0])
            seg_map = {s["segment_id"]: s["label"] for s in seg_payload["segments"]}
            segment_label = seg_map.get(cid)

        return {
            "probability": round(prob, 4),
            "risk_band": self.classify_risk_band(prob),
            "model_version": str(payload.get("model_version", "1.0.0")),
            "early_warning_indicators": self.extract_early_warnings(features),
            "segment_label": segment_label,
        }

    def explain(
        self,
        artifact_path: str,
        reference_csv_path: str | None,
        features: dict[str, Any],
    ) -> dict[str, Any]:
        payload = self._load_joblib(artifact_path)
        row = {col: features.get(col) for col in REQUIRED_FEATURE_COLUMNS}
        df_row = pd.DataFrame([row])

        bg_df = df_row
        if reference_csv_path and Path(reference_csv_path).exists():
            ref_path = Path(reference_csv_path)
            bg_df = pd.read_csv(ref_path) if ref_path.suffix.lower() == ".csv" else pd.read_excel(ref_path)

        return explain_instance(
            payload["pipeline"],
            df_row,
            bg_df,
            model_version=str(payload.get("model_version", "1.0.0")),
        )


ml_service = MLService()
