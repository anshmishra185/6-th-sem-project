from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from app.core.exceptions import AppException
from app.services.reliability_service import ReliabilityService

_SCHEMA_PATH = (
    Path(__file__).resolve().parents[3]
    / "trained_models"
    / "catboost_regression_feature_schema.json"
)


@lru_cache(maxsize=1)
def _load_required_schema() -> Dict[str, Any]:
    if not _SCHEMA_PATH.is_file():
        return {"feature_columns": [], "categorical_features": [], "numeric_features": []}
    return json.loads(_SCHEMA_PATH.read_text(encoding="utf-8"))


class LiveMLCompatibilityService:
    """
    Strictly validates whether live railway + user-supplied inputs satisfy the exact
    40-feature pre-departure schema of RailAI 2.0's 6 trained models.
    REFUSES to fabricate missing operational/asset features.
    """

    def check_compatibility(
        self,
        live_context: Dict[str, Any],
        user_supplied_features: Dict[str, Any],
    ) -> Dict[str, Any]:
        schema = _load_required_schema()
        required: List[str] = list(schema.get("feature_columns", []))
        combined: Dict[str, Any] = {}
        for src in (live_context, user_supplied_features):
            for k, v in (src or {}).items():
                if v is not None and v != "":
                    combined[k] = v

        present = [col for col in required if col in combined]
        missing = [col for col in required if col not in combined]
        weather_only_ignored = [
            k
            for k in combined
            if k in ("temperature_c", "apparent_temperature_c", "relative_humidity_pct", "precipitation_mm", "wind_speed_kmh", "visibility_m", "weather_code")
        ]
        return {
            "compatible": len(missing) == 0 and len(required) > 0,
            "required_feature_count": len(required),
            "present_feature_count": len(present),
            "missing_feature_count": len(missing),
            "present_features": present,
            "missing_features": missing,
            "non_model_weather_fields_ignored": weather_only_ignored,
            "resolved_features": {col: combined[col] for col in present},
            "reason": (
                "All 40 required pre-departure features are provided."
                if not missing
                else (
                    f"Cannot run honest AI prediction: {len(missing)} of {len(required)} required "
                    "pre-departure model features are missing. RailAI 2.0 refuses to fabricate missing "
                    "locomotive, coach, rake, maintenance, or historical corridor features."
                )
            ),
        }

    def predict_classification(
        self,
        model_key: str,
        live_context: Dict[str, Any],
        user_supplied_features: Dict[str, Any],
    ) -> Dict[str, Any]:
        report = self.check_compatibility(live_context, user_supplied_features)
        if not report["compatible"]:
            raise AppException(
                report["reason"],
                status_code=422,
                error_code="MISSING_MODEL_FEATURES",
                details={
                    "required_feature_count": report["required_feature_count"],
                    "present_feature_count": report["present_feature_count"],
                    "missing_feature_count": report["missing_feature_count"],
                    "missing_features": report["missing_features"],
                    "non_model_weather_fields_ignored": report["non_model_weather_fields_ignored"],
                },
            )
        result = ReliabilityService().predict_classification_calibrated(
            model_key, {"features": report["resolved_features"]}
        )
        result["input_mode"] = "verified_complete_feature_vector"
        result["data_label"] = "AI PREDICTION (SEPARATE FROM LIVE RAILWAY OBSERVATIONS)"
        result["explainability_url"] = "/explainability"
        result["reliability_url"] = "/reliability"
        return result

    def predict_regression(
        self,
        model_key: str,
        live_context: Dict[str, Any],
        user_supplied_features: Dict[str, Any],
        coverage_level: float = 0.90,
    ) -> Dict[str, Any]:
        report = self.check_compatibility(live_context, user_supplied_features)
        if not report["compatible"]:
            raise AppException(
                report["reason"],
                status_code=422,
                error_code="MISSING_MODEL_FEATURES",
                details={
                    "required_feature_count": report["required_feature_count"],
                    "present_feature_count": report["present_feature_count"],
                    "missing_feature_count": report["missing_feature_count"],
                    "missing_features": report["missing_features"],
                    "non_model_weather_fields_ignored": report["non_model_weather_fields_ignored"],
                },
            )
        result = ReliabilityService().predict_regression_interval(
            model_key, {"features": report["resolved_features"]}, coverage_level=coverage_level
        )
        result["input_mode"] = "verified_complete_feature_vector"
        result["data_label"] = "AI PREDICTION (SEPARATE FROM LIVE RAILWAY OBSERVATIONS)"
        result["explainability_url"] = "/explainability"
        result["reliability_url"] = "/reliability"
        return result
