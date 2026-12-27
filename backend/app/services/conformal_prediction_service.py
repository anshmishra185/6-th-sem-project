from __future__ import annotations

from typing import Any, Dict, Optional

from app.services.calibration_service import CalibrationService


class ConformalPredictionService:
    """Provides finite-sample split conformal prediction intervals (80%, 90%, 95%) for regressors."""

    def __init__(self) -> None:
        self.cal_svc = CalibrationService()

    def get_model_uncertainty_info(self, model_key: str) -> Optional[Dict[str, Any]]:
        meta = self.cal_svc.load_metadata()
        if not meta:
            return None
        return (meta.get("regression") or {}).get(model_key.lower())

    def compute_interval(
        self, model_key: str, predicted_minutes: float, coverage_level: float = 0.90
    ) -> Optional[Dict[str, Any]]:
        info = self.get_model_uncertainty_info(model_key)
        if not info:
            return None
        cov_pct = str(int(round(coverage_level * 100)))
        quantiles = info.get("quantiles_minutes") or {}
        if cov_pct not in quantiles:
            return None
        q_hat = float(quantiles[cov_pct])
        lower = round(max(0.0, float(predicted_minutes) - q_hat), 1)
        upper = round(float(predicted_minutes) + q_hat, 1)
        ev = (info.get("coverage_evaluation") or {}).get(cov_pct) or {}
        return {
            "lower": lower,
            "upper": upper,
            "width": round(upper - lower, 1),
            "q_hat_minutes": round(q_hat, 3),
            "coverage_level": round(float(int(cov_pct)) / 100.0, 2),
            "empirical_coverage_2024_pct": ev.get("empirical_coverage_pct"),
            "method": info.get("method"),
        }

    def get_regression_comparison(self) -> Dict[str, Any]:
        meta = self.cal_svc.load_metadata()
        if not meta:
            return {"available": False, "models": [], "message": "Conformal metadata not generated yet."}
        reg_map = meta.get("regression") or {}
        models = [reg_map[k] for k in ("catboost", "xgboost", "lightgbm") if k in reg_map]
        if not models:
            return {"available": False, "models": [], "message": "No regression uncertainty records available."}
        leaders = {
            "rmse": min(models, key=lambda m: float(m["rmse"]))["display_name"],
            "mae": min(models, key=lambda m: float(m["mae"]))["display_name"],
            "r2": max(models, key=lambda m: float(m["r2"]))["display_name"],
            "width_90": min(models, key=lambda m: float(m["coverage_evaluation"]["90"]["mean_interval_width_min"]))["display_name"],
        }
        return {
            "available": True,
            "calibration_split": meta.get("calibration_split"),
            "test_split": meta.get("test_split"),
            "models": models,
            "metric_leaders": leaders,
            "generated_at_ist": meta.get("generated_at_ist"),
        }
