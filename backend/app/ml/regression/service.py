from __future__ import annotations

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, ServiceNotConfiguredError
from app.core.logging import logger
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.regression.inference_service import RegressionInferenceService
from app.ml.regression.model_loader import (
    get_catboost_regressor_loader,
    get_lightgbm_regressor_loader,
    get_xgboost_regressor_loader,
)

SUPPORTED_REG_CRITERIA = {
    "balanced": "Weighted composite across RMSE (35%), MAE (35%), R² (20%), and speed (10%) — never selects using a single metric alone.",
    "rmse": "Lowest held-out 2024 Root Mean Squared Error (penalizes large delay errors more heavily).",
    "mae": "Lowest held-out 2024 Mean Absolute Error (average error in minutes).",
    "r2": "Highest held-out 2024 R² score (variance explained; can be negative for poor fits).",
    "speed": "Fastest batch inference latency on the 214,247-row held-out 2024 test set.",
}


def _reg_specs():
    return [
        ("catboost", "CatBoost Regressor", get_catboost_regressor_loader()),
        ("xgboost", "XGBoost Regressor", get_xgboost_regressor_loader()),
        ("lightgbm", "LightGBM Regressor", get_lightgbm_regressor_loader()),
    ]


class RegressionService:
    """Coordinates independent CatBoost, XGBoost & LightGBM delay-duration regressors."""

    def list_models_detailed(self) -> List[Dict[str, Any]]:
        entries: List[Dict[str, Any]] = []
        for key, display, loader in _reg_specs():
            ready = loader.is_ready
            meta = loader.metadata or {}
            test_m = meta.get("test_metrics") or {}
            val_m = meta.get("validation_metrics") or {}
            train_m = meta.get("train_metrics") or {}
            has_metrics = test_m.get("rmse") is not None and test_m.get("mae") is not None
            ds = meta.get("dataset") or {}
            entries.append(
                {
                    "model_key": key,
                    "registry_key": f"{key}-reg",
                    "display_name": display,
                    "model_name": meta.get("model_name", display.replace(" ", "")),
                    "version": f"v{meta.get('version', '1.0')}" if ready else "—",
                    "task": "regression",
                    "unit": "minutes",
                    "loaded": ready,
                    "status": "Loaded" if ready else "Not Loaded",
                    "validation_status": "Validation Passed" if (ready and has_metrics) else "Validation Pending",
                    "trained_at": to_utc_iso(meta.get("trained_at")),
                    "trained_at_ist": format_ist_datetime(meta.get("trained_at")),
                    "training_time_seconds": meta.get("training_time_seconds"),
                    "best_iteration": meta.get("best_iteration"),
                    "batch_inference_ms_214k": meta.get("batch_inference_ms_214k"),
                    "data_split": ds.get("split_strategy"),
                    "test_rows": ds.get("test_rows_used"),
                    "train_rows": ds.get("train_rows_used"),
                    "val_rows": ds.get("val_rows_used"),
                    "mae": test_m.get("mae"),
                    "rmse": test_m.get("rmse"),
                    "r2": test_m.get("r2"),
                    "median_ae": test_m.get("median_ae"),
                    "within_15m_pct": test_m.get("within_15m_pct"),
                    "within_30m_pct": test_m.get("within_30m_pct"),
                    "within_60m_pct": test_m.get("within_60m_pct"),
                    "over_60m_pct": test_m.get("over_60m_pct"),
                    "train_metrics": train_m if train_m else None,
                    "validation_metrics": val_m if val_m else None,
                    "diagnostics": meta.get("diagnostics") if ready else None,
                    "feature_importance": meta.get("feature_importance") if ready else None,
                    "feature_count": len(meta.get("feature_columns", [])) if meta else 0,
                    "target_column": meta.get("target_column", "delay_minutes"),
                    "error": None if ready else loader.load_error,
                }
            )
        return entries

    def select_best_model(self, criterion: str = "balanced") -> Dict[str, Any]:
        if criterion not in SUPPORTED_REG_CRITERIA:
            raise AppException(
                f"Invalid criterion '{criterion}'. Supported: {', '.join(SUPPORTED_REG_CRITERIA)}.",
                status_code=400,
                error_code="INVALID_CRITERION",
            )
        models = self.list_models_detailed()
        eligible = [
            m for m in models if m["loaded"] and m["rmse"] is not None and m["mae"] is not None and m["r2"] is not None
        ]
        if not eligible:
            raise ServiceNotConfiguredError("No loaded regression models are available.")

        def _norm_lower_better(vals: List[float], v: float) -> float:
            lo, hi = min(vals), max(vals)
            return 1.0 if hi <= lo else 1.0 - ((v - lo) / (hi - lo))

        def _norm_higher_better(vals: List[float], v: float) -> float:
            lo, hi = min(vals), max(vals)
            return 1.0 if hi <= lo else (v - lo) / (hi - lo)

        rmses = [float(m["rmse"]) for m in eligible]
        maes = [float(m["mae"]) for m in eligible]
        r2s = [float(m["r2"]) for m in eligible]
        lats = [float(m["batch_inference_ms_214k"] or 1.0) for m in eligible]

        ranked = []
        for m in eligible:
            if criterion == "balanced":
                score = (
                    0.35 * _norm_lower_better(rmses, float(m["rmse"]))
                    + 0.35 * _norm_lower_better(maes, float(m["mae"]))
                    + 0.20 * _norm_higher_better(r2s, float(m["r2"]))
                    + 0.10 * _norm_lower_better(lats, float(m["batch_inference_ms_214k"] or 1.0))
                )
            elif criterion == "rmse":
                score = -float(m["rmse"])
            elif criterion == "mae":
                score = -float(m["mae"])
            elif criterion == "r2":
                score = float(m["r2"])
            else:
                score = -float(m["batch_inference_ms_214k"] or 999999.0)

            ranked.append(
                {
                    "model_key": m["model_key"],
                    "model_name": m["model_name"],
                    "version": m["version"],
                    "score": round(score, 4),
                    "mae": m["mae"],
                    "rmse": m["rmse"],
                    "r2": m["r2"],
                    "median_ae": m["median_ae"],
                    "batch_inference_ms_214k": m["batch_inference_ms_214k"],
                }
            )

        ranked.sort(key=lambda x: x["score"], reverse=True)
        winner = ranked[0]
        winner_full = next(m for m in eligible if m["model_key"] == winner["model_key"])

        reason_map = {
            "balanced": (
                f"{winner['model_name']} {winner['version']} achieved the highest balanced regression score "
                f"({winner['score']:.4f}) across RMSE ({winner['rmse']:.2f} min), MAE ({winner['mae']:.2f} min), "
                f"R² ({winner['r2']:.4f}), and latency ({winner['batch_inference_ms_214k']} ms)."
            ),
            "rmse": f"{winner['model_name']} {winner['version']} achieved the lowest held-out 2024 RMSE ({winner['rmse']:.3f} min).",
            "mae": f"{winner['model_name']} {winner['version']} achieved the lowest held-out 2024 MAE ({winner['mae']:.3f} min).",
            "r2": f"{winner['model_name']} {winner['version']} achieved the highest held-out 2024 R² ({winner['r2']:.4f}).",
            "speed": f"{winner['model_name']} {winner['version']} achieved the fastest batch inference latency ({winner['batch_inference_ms_214k']} ms).",
        }
        return {
            "criterion": criterion,
            "criterion_description": SUPPORTED_REG_CRITERIA[criterion],
            "selected_model": winner_full,
            "ranking": ranked,
            "reason": reason_map[criterion],
            "disclaimer": "Selected strictly by the configured criterion — no single metric establishes a universally best regressor.",
        }

    def comparison_payload(self) -> Dict[str, Any]:
        models = self.list_models_detailed()
        loaded_models = [m for m in models if m["loaded"] and m["rmse"] is not None]
        if not loaded_models:
            return {
                "available": False,
                "task": "regression",
                "models": models,
                "metric_leaders": {},
                "best_selection_reason": None,
                "message": "No trained regression models loaded yet.",
            }

        leaders = {
            "mae": min(loaded_models, key=lambda m: float(m["mae"]))["model_name"],
            "rmse": min(loaded_models, key=lambda m: float(m["rmse"]))["model_name"],
            "r2": max(loaded_models, key=lambda m: float(m["r2"]))["model_name"],
            "median_ae": min(loaded_models, key=lambda m: float(m["median_ae"]))["model_name"],
            "batch_inference_ms_214k": min(
                loaded_models, key=lambda m: float(m["batch_inference_ms_214k"] or 999999.0)
            )["model_name"],
        }
        best = self.select_best_model("balanced")
        return {
            "available": True,
            "task": "regression",
            "unit": "minutes",
            "test_split": "Held-out 2024 (214,247 records)",
            "models": models,
            "metric_leaders": leaders,
            "best_model_key": best["selected_model"]["model_key"],
            "best_selection_reason": best["reason"],
            "supported_criteria": SUPPORTED_REG_CRITERIA,
            "metric_explanations": {
                "mae": "Lower MAE is generally better (average absolute error in minutes).",
                "rmse": "Lower RMSE is generally better (penalizes large delay errors more strongly).",
                "r2": "Higher R² is generally better (proportion of variance explained; can be negative).",
                "median_ae": "Lower Median AE shows typical error unaffected by extreme delay outliers.",
            },
            "timestamp": to_utc_iso(utc_now()),
            "timestamp_ist": format_ist_datetime(utc_now()),
            "timezone": IST_TIMEZONE_NAME,
        }

    def predict(
        self,
        model_key: str,
        payload: Dict[str, Any],
        criterion: str = "balanced",
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        req_key = (model_key or "best").lower()
        reason = None
        target_key = req_key
        if target_key == "best":
            best = self.select_best_model(criterion)
            target_key = best["selected_model"]["model_key"]
            reason = best["reason"]

        result = RegressionInferenceService().predict_by_key(target_key, payload)
        result["requested_model"] = req_key
        if reason:
            result["best_selection_reason"] = reason
            result["selection_criterion"] = criterion

        if db is not None:
            self._log_prediction(db, result, payload)
        return result

    def _log_prediction(self, db: Session, result: Dict[str, Any], payload: Dict[str, Any]) -> None:
        from app.database.models import RegressionPredictionLog

        try:
            db.add(
                RegressionPredictionLog(
                    model_key=result["model_key"],
                    model_name=result["model_name"],
                    model_version=result["model_version"],
                    train_number=result.get("train_number"),
                    predicted_delay_minutes=float(result["predicted_delay_minutes"]),
                    observed_delay_minutes=None,  # Strictly NULL — never store prediction as actual delay
                    prediction_type="regression",
                    request_payload=payload,
                )
            )
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.debug("Skipped regression_predictions DB log: %s", exc)

    def sync_registry_to_db(self, db: Session) -> None:
        """Persist regression model metadata & verified metrics into existing model_registry table."""
        from app.database.models import ModelRegistryEntry

        try:
            for m in self.list_models_detailed():
                row = db.query(ModelRegistryEntry).filter_by(model_key=m["registry_key"]).first()
                if row is None:
                    row = ModelRegistryEntry(
                        model_key=m["registry_key"],
                        model_name=m["model_name"],
                        version=m["version"],
                    )
                    db.add(row)
                row.model_name = m["model_name"]
                row.version = m["version"]
                row.task = "regression"
                row.status = m["status"]
                row.is_calibrated = False
                row.trained_at = m["trained_at"]
                row.metrics_json = {
                    "mae": m["mae"],
                    "rmse": m["rmse"],
                    "r2": m["r2"],
                    "median_ae": m["median_ae"],
                    "batch_inference_ms_214k": m["batch_inference_ms_214k"],
                    "within_15m_pct": m["within_15m_pct"],
                    "within_30m_pct": m["within_30m_pct"],
                    "within_60m_pct": m["within_60m_pct"],
                }
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.debug("Skipped regression model_registry sync: %s", exc)
