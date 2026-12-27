from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now

import pandas as pd

from app.core.exceptions import AppException, ServiceNotConfiguredError
from app.ml.lightgbm.model_loader import LightGBMModelLoader, get_lightgbm_loader
from app.ml.lightgbm.preprocessing import (
    prepare_payload_for_lightgbm,
    transform_for_lightgbm,
)
from app.ml.preprocessing import FEATURE_COLUMNS


class LightGBMInferenceService:
    """Independent real LightGBM classification inference service."""

    def __init__(self, loader: LightGBMModelLoader | None = None) -> None:
        self.loader = loader or get_lightgbm_loader()

    def predict_classification(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if not self.loader.is_ready:
            raise ServiceNotConfiguredError(
                self.loader.load_error
                or "LightGBM classification model is not loaded. Run train_lightgbm.py first."
            )

        if not isinstance(payload, dict) or not payload:
            raise AppException(
                "Prediction payload must be a non-empty JSON object.",
                status_code=400,
                error_code="INVALID_PREDICTION_INPUT",
            )

        meta = self.loader.metadata or {}
        defaults: Dict[str, Any] = meta.get("training_feature_defaults", {})
        zone_lookup: Dict[str, Dict[str, Any]] = meta.get("zone_lookup", {})
        category_levels: Dict[str, list[str]] = meta.get("category_levels", {})

        mapped, imputed_fields = prepare_payload_for_lightgbm(payload, defaults, zone_lookup)

        raw_hour = mapped.get("departure_hour")
        if raw_hour is not None:
            try:
                h = int(float(raw_hour))
                if not (0 <= h <= 23):
                    raise ValueError("out of range")
            except (TypeError, ValueError):
                raise AppException(
                    "Invalid departure_hour. Must be an integer between 0 and 23.",
                    status_code=400,
                    error_code="INVALID_DEPARTURE_HOUR",
                )

        raw_month = mapped.get("month")
        if raw_month is not None:
            try:
                m = int(float(raw_month))
                if not (1 <= m <= 12):
                    raise ValueError("out of range")
            except (TypeError, ValueError):
                raise AppException(
                    "Invalid month. Must be an integer between 1 and 12.",
                    status_code=400,
                    error_code="INVALID_MONTH",
                )

        df = pd.DataFrame([mapped])
        X = transform_for_lightgbm(df, defaults, category_levels)

        try:
            delayed_prob = float(self.loader.model.predict(X)[0])
            pred_int = 1 if delayed_prob >= 0.5 else 0
        except Exception as exc:
            raise AppException(
                f"LightGBM inference failed: {exc}",
                status_code=500,
                error_code="INFERENCE_ERROR",
            )

        pred_class = "Delayed" if pred_int == 1 else "On Time"
        now_utc = utc_now()
        now_iso = to_utc_iso(now_utc)
        now_ist = format_ist_datetime(now_utc)
        prediction_id = f"LGB-{uuid.uuid4().hex[:10].upper()}"
        train_number = str(mapped.get("train_number", "—"))
        model_name = meta.get("model_name", "LightGBMClassifier")
        model_version = str(meta.get("version", "1.0"))

        return {
            "status": "success",
            "prediction_id": prediction_id,
            "train_number": train_number,
            "prediction": {
                "class": pred_class,
                "probability": round(delayed_prob, 4),
                "probability_pct": round(delayed_prob * 100, 2),
                "is_calibrated_probability": False,
                "probability_label": "Raw model predicted probability (uncalibrated)",
            },
            # Compatible with existing React TrainPrediction.tsx result card
            "delay_probability": round(delayed_prob * 100, 1),
            "confidence_level": (
                "High"
                if abs(delayed_prob - 0.5) >= 0.3
                else "Moderate"
                if abs(delayed_prob - 0.5) >= 0.15
                else "Low"
            ),
            "confidence_note": (
                "Raw predicted probability from trained LightGBMClassifier (NOT calibrated confidence). "
                + (
                    f"{len(imputed_fields)} unprovided dataset columns defaulted to training-set medians/modes."
                    if imputed_fields
                    else "All model features were explicitly provided."
                )
            ),
            "is_calibrated_probability": False,
            "model": {
                "name": model_name,
                "version": model_version,
            },
            "model_version": f"{model_name} v{model_version}",
            "imputed_feature_count": len(imputed_fields),
            "imputed_features": imputed_fields,
            "features_used_count": len(FEATURE_COLUMNS),
            "timestamp": now_iso,
            "timestamp_ist": now_ist,
            "timezone": IST_TIMEZONE_NAME,
            "source": "trained_model",
        }
