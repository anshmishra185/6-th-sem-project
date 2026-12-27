from __future__ import annotations

from typing import Any, Dict

from app.core.exceptions import AppException
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.inference_service import CatBoostInferenceService
from app.ml.lightgbm.inference_service import LightGBMInferenceService
from app.ml.regression.service import RegressionService
from app.ml.xgboost.inference_service import XGBoostInferenceService
from app.services.calibration_service import CalibrationService
from app.services.conformal_prediction_service import ConformalPredictionService


class ReliabilityService:
    """Unified prediction reliability & uncertainty coordinator over all 6 trained models."""

    def __init__(self) -> None:
        self.cal_svc = CalibrationService()
        self.conf_svc = ConformalPredictionService()

    def models_status(self) -> Dict[str, Any]:
        clf_cmp = self.cal_svc.get_classification_comparison()
        reg_cmp = self.conf_svc.get_regression_comparison()
        clf_count = len(clf_cmp.get("models", []))
        reg_count = len(reg_cmp.get("models", []))
        return {
            "status": "ok" if (clf_count == 3 and reg_count == 3) else ("degraded" if (clf_count + reg_count) > 0 else "unavailable"),
            "classification_calibrated_count": clf_count,
            "regression_conformal_count": reg_count,
            "total_models": 6,
            "ready_count": clf_count + reg_count,
            "classification": [
                {
                    "model_key": m["model_key"],
                    "display_name": m["display_name"],
                    "version": m["version"],
                    "calibration_status": m["calibration_status"],
                    "method": m["selected_method"],
                    "brier_after": m["calibrated_metrics"]["brier_score"],
                    "ece_after": m["calibrated_metrics"]["ece"],
                }
                for m in clf_cmp.get("models", [])
            ],
            "regression": [
                {
                    "model_key": m["model_key"],
                    "display_name": m["display_name"],
                    "version": m["version"],
                    "uncertainty_status": m["uncertainty_status"],
                    "method": m["method"],
                    "coverage_90_pct": m["coverage_evaluation"]["90"]["empirical_coverage_pct"],
                    "mean_width_90_min": m["coverage_evaluation"]["90"]["mean_interval_width_min"],
                }
                for m in reg_cmp.get("models", [])
            ],
        }

    def predict_classification_calibrated(self, model_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        key = model_key.lower()
        if key == "catboost":
            base = CatBoostInferenceService().predict_classification(payload)
        elif key == "xgboost":
            base = XGBoostInferenceService().predict_classification(payload)
        elif key == "lightgbm":
            base = LightGBMInferenceService().predict_classification(payload)
        else:
            raise AppException(f"Unknown classification model '{model_key}'.", status_code=400, error_code="INVALID_MODEL_KEY")

        raw_prob = float(base["prediction"]["probability"])
        cal_prob = self.cal_svc.calibrate_probability(key, raw_prob)
        cal_obj = self.cal_svc.get_calibrator(key)
        now_utc = utc_now()

        final_class = "Delayed" if (cal_prob if cal_prob is not None else raw_prob) >= 0.5 else "On Time"
        return {
            "success": True,
            "model_key": key,
            "model": base["model"]["name"],
            "model_version": base["model_version"],
            "train_number": base.get("train_number"),
            "raw_probability": round(raw_prob, 4),
            "raw_probability_pct": round(raw_prob * 100, 2),
            "calibrated_probability": cal_prob,
            "calibrated_probability_pct": round(cal_prob * 100, 2) if cal_prob is not None else None,
            "calibration_method": cal_obj["method"] if cal_obj else None,
            "calibration_status": "available" if cal_prob is not None else "unavailable",
            "reliability_label": "Calibrated probability available" if cal_prob is not None else "Calibration unavailable",
            "prediction": final_class,
            "raw_prediction": base["prediction"]["class"],
            "disclaimer": (
                "Calibrated probability reflects historical event frequency on the unseen 2023–2024 splits. "
                "It does NOT guarantee correctness for any individual journey."
            ),
            "timestamp": to_utc_iso(now_utc),
            "timestamp_ist": format_ist_datetime(now_utc),
            "timezone": IST_TIMEZONE_NAME,
        }

    def predict_regression_interval(
        self, model_key: str, payload: Dict[str, Any], coverage_level: float = 0.90
    ) -> Dict[str, Any]:
        if coverage_level not in (0.80, 0.90, 0.95):
            raise AppException(
                "Supported coverage levels are 0.80, 0.90, and 0.95.",
                status_code=400,
                error_code="INVALID_COVERAGE_LEVEL",
            )
        base = RegressionService().predict(model_key, payload)
        pred_min = float(base["predicted_delay_minutes"])
        interval = self.conf_svc.compute_interval(base["model_key"], pred_min, coverage_level=coverage_level)
        now_utc = utc_now()
        return {
            "success": True,
            "model_key": base["model_key"],
            "model": base["model"],
            "model_version": base["model_version"],
            "train_number": base.get("train_number"),
            "predicted_delay_minutes": pred_min,
            "unit": "minutes",
            "prediction_interval": interval,
            "uncertainty_status": "available" if interval is not None else "unavailable",
            "reliability_label": "Prediction interval available" if interval is not None else "Uncertainty not estimated",
            "disclaimer": (
                "Prediction intervals estimate uncertainty for a single new journey under approximate exchangeability "
                "(NOT a confidence interval for the mean). Coverage is NOT guaranteed under arbitrary distribution shifts."
            ),
            "timestamp": to_utc_iso(now_utc),
            "timestamp_ist": format_ist_datetime(now_utc),
            "timezone": IST_TIMEZONE_NAME,
        }

    def summary(self) -> Dict[str, Any]:
        return {
            "status": self.models_status(),
            "classification": self.cal_svc.get_classification_comparison(),
            "regression": self.conf_svc.get_regression_comparison(),
        }
