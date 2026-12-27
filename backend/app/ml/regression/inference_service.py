from __future__ import annotations

import time
import uuid
from typing import Any, Dict

import numpy as np
import pandas as pd

from app.core.exceptions import AppException, ServiceNotConfiguredError
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.preprocessing import (
    CATEGORICAL_FEATURES,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    map_frontend_form_to_features,
    preprocess_dataframe,
)
from app.ml.regression.model_loader import (
    get_catboost_regressor_loader,
    get_lightgbm_regressor_loader,
    get_xgboost_regressor_loader,
)


def _delay_status(minutes: float) -> str:
    if minutes <= 15:
        return "On Time Expected"
    if minutes <= 45:
        return "Minor Delay"
    if minutes <= 90:
        return "Moderate Delay"
    return "Severe Delay"


def _validate_and_map(payload: Dict[str, Any], meta: Dict[str, Any]):
    if not isinstance(payload, dict) or not payload:
        raise AppException(
            "Prediction payload must be a non-empty JSON object.",
            status_code=400,
            error_code="INVALID_PREDICTION_INPUT",
        )
    defaults = meta.get("training_feature_defaults", {})
    zone_lookup = meta.get("zone_lookup", {})
    mapped, imputed = map_frontend_form_to_features(payload, defaults, zone_lookup)

    raw_hour = mapped.get("departure_hour")
    try:
        hour_int = int(float(raw_hour))
        if hour_int < 0 or hour_int > 23:
            raise ValueError()
        mapped["departure_hour"] = hour_int
    except (TypeError, ValueError):
        raise AppException(
            "Invalid departure_hour. Must be an integer between 0 and 23.",
            status_code=400,
            error_code="INVALID_DEPARTURE_HOUR",
        )

    clean_df = preprocess_dataframe(pd.DataFrame([mapped]), defaults)
    return mapped, imputed, clean_df


def _format_response(
    model_key: str,
    model_display: str,
    meta: Dict[str, Any],
    mapped: Dict[str, Any],
    imputed: list[str],
    pred_raw: float,
    elapsed_ms: float,
) -> Dict[str, Any]:
    pred_min = round(max(0.0, float(pred_raw)), 1)
    test_metrics = meta.get("test_metrics") or {}
    rmse = float(test_metrics.get("rmse") or 0.0)
    # Honest residual-spread display reference (NOT a calibrated conformal interval!)
    lower_ref = round(max(0.0, pred_min - rmse), 1) if rmse > 0 else None
    upper_ref = round(pred_min + rmse, 1) if rmse > 0 else None

    now_utc = utc_now()
    model_name = meta.get("model_name", model_display)
    model_version = str(meta.get("version", "1.0"))
    prefix = {"catboost": "CBR", "xgboost": "XGBR", "lightgbm": "LGBR"}.get(model_key, "REG")

    return {
        "success": True,
        "status": "success",
        "prediction_id": f"{prefix}-{uuid.uuid4().hex[:10].upper()}",
        "train_number": str(mapped.get("train_number", "—")),
        "model_key": model_key,
        "model": model_display,
        "model_name": model_name,
        "model_version": f"{model_name} v{model_version}",
        "model_status": "loaded",
        "prediction_type": "regression",
        "predicted_delay_minutes": pred_min,
        "unit": "minutes",
        "status_label": _delay_status(pred_min),
        "reference_spread_note": (
            f"Indicative ±1 test RMSE ({rmse:.1f} min) spread — not a calibrated conformal prediction interval."
            if rmse > 0
            else None
        ),
        "lower_bound_minutes": lower_ref,
        "upper_bound_minutes": upper_ref,
        "inference_time_ms": round(elapsed_ms, 2),
        "imputed_feature_count": len(imputed),
        "features_used_count": len(FEATURE_COLUMNS),
        "timestamp": to_utc_iso(now_utc),
        "timestamp_ist": format_ist_datetime(now_utc),
        "timezone": IST_TIMEZONE_NAME,
        "source": "trained_model",
    }


class RegressionInferenceService:
    """Runs isolated delay-duration regression inference for CatBoost, XGBoost, or LightGBM."""

    def predict_catboost(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        loader = get_catboost_regressor_loader()
        if not loader.is_ready:
            raise ServiceNotConfiguredError(
                loader.load_error or "CatBoostRegressor is not loaded."
            )
        meta = loader.metadata or {}
        mapped, imputed, clean_df = _validate_and_map(payload, meta)
        t0 = time.perf_counter()
        try:
            pred = float(loader.model.predict(clean_df)[0])
        except Exception as exc:
            raise AppException(f"CatBoostRegressor inference failed: {exc}", status_code=500, error_code="INFERENCE_ERROR")
        return _format_response("catboost", "CatBoost Regressor", meta, mapped, imputed, pred, (time.perf_counter() - t0) * 1000)

    def predict_xgboost(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        loader = get_xgboost_regressor_loader()
        if not loader.is_ready:
            raise ServiceNotConfiguredError(
                loader.load_error or "XGBoostRegressor is not loaded."
            )
        meta = loader.metadata or {}
        mapped, imputed, clean_df = _validate_and_map(payload, meta)
        enc_df = clean_df.copy()
        enc_df[CATEGORICAL_FEATURES] = loader.encoder.transform(clean_df[CATEGORICAL_FEATURES].astype(str))
        for col in FEATURE_COLUMNS:
            enc_df[col] = enc_df[col].astype(np.float32)

        t0 = time.perf_counter()
        try:
            pred = float(loader.model.predict(enc_df)[0])
        except Exception as exc:
            raise AppException(f"XGBoostRegressor inference failed: {exc}", status_code=500, error_code="INFERENCE_ERROR")
        return _format_response("xgboost", "XGBoost Regressor", meta, mapped, imputed, pred, (time.perf_counter() - t0) * 1000)

    def predict_lightgbm(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        loader = get_lightgbm_regressor_loader()
        if not loader.is_ready:
            raise ServiceNotConfiguredError(
                loader.load_error or "LightGBMRegressor is not loaded."
            )
        meta = loader.metadata or {}
        mapped, imputed, clean_df = _validate_and_map(payload, meta)
        cat_levels = meta.get("category_levels", {})
        lgb_df = clean_df.copy()
        for col in CATEGORICAL_FEATURES:
            allowed = list(cat_levels.get(col, []))
            allowed_set = set(allowed)
            s = lgb_df[col].astype(str).where(lgb_df[col].astype(str).isin(allowed_set), pd.NA)
            lgb_df[col] = pd.Categorical(s, categories=allowed)
        for col in NUMERIC_FEATURES:
            lgb_df[col] = pd.to_numeric(lgb_df[col], errors="coerce").astype(np.float32)

        t0 = time.perf_counter()
        try:
            pred = float(loader.model.predict(lgb_df)[0])
        except Exception as exc:
            raise AppException(f"LightGBMRegressor inference failed: {exc}", status_code=500, error_code="INFERENCE_ERROR")
        return _format_response("lightgbm", "LightGBM Regressor", meta, mapped, imputed, pred, (time.perf_counter() - t0) * 1000)

    def predict_by_key(self, model_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        key = model_key.lower()
        if key == "catboost":
            return self.predict_catboost(payload)
        if key == "xgboost":
            return self.predict_xgboost(payload)
        if key == "lightgbm":
            return self.predict_lightgbm(payload)
        raise AppException(
            f"Unknown regression model '{model_key}'. Supported: catboost, xgboost, lightgbm, best.",
            status_code=400,
            error_code="INVALID_MODEL_KEY",
        )
