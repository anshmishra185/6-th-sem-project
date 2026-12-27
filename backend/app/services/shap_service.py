from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Tuple

import numpy as np
import pandas as pd
import xgboost as xgb
from catboost import Pool

from app.core.exceptions import AppException, ServiceNotConfiguredError
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.lightgbm.model_loader import get_lightgbm_loader
from app.ml.model_loader import get_model_loader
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
from app.ml.xgboost.model_loader import get_xgboost_loader

TaskType = Literal["classification", "regression"]
ModelKey = Literal["catboost", "xgboost", "lightgbm"]

SHAP_CACHE_DIR = Path(__file__).resolve().parent.parent.parent / "trained_models" / "shap_cache"
SHAP_PLOTS_DIR = SHAP_CACHE_DIR / "plots"

VALID_MODEL_KEYS = ("catboost", "xgboost", "lightgbm")


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def get_loader(task: TaskType, model_key: str):
    key = model_key.lower()
    if key not in VALID_MODEL_KEYS:
        raise AppException(
            f"Unknown model '{model_key}'. Supported: catboost, xgboost, lightgbm.",
            status_code=400,
            error_code="INVALID_MODEL_KEY",
        )
    if task == "classification":
        return {
            "catboost": get_model_loader(),
            "xgboost": get_xgboost_loader(),
            "lightgbm": get_lightgbm_loader(),
        }[key]
    return {
        "catboost": get_catboost_regressor_loader(),
        "xgboost": get_xgboost_regressor_loader(),
        "lightgbm": get_lightgbm_regressor_loader(),
    }[key]


def _prepare_model_matrix(
    task: TaskType,
    model_key: str,
    loader,
    clean_df: pd.DataFrame,
):
    """Apply the EXACT model-specific encoding used during training (zero pipeline mixing)."""
    meta = loader.metadata or {}
    if model_key == "catboost":
        return Pool(clean_df, cat_features=CATEGORICAL_FEATURES), clean_df
    if model_key == "xgboost":
        enc = clean_df.copy()
        enc[CATEGORICAL_FEATURES] = loader.encoder.transform(clean_df[CATEGORICAL_FEATURES].astype(str))
        for c in FEATURE_COLUMNS:
            enc[c] = enc[c].astype(np.float32)
        return enc, enc
    # lightgbm
    enc = clean_df.copy()
    cat_levels = meta.get("category_levels", {})
    for c in CATEGORICAL_FEATURES:
        allowed = list(cat_levels.get(c, []))
        s = enc[c].astype(str).where(enc[c].astype(str).isin(set(allowed)), pd.NA)
        enc[c] = pd.Categorical(s, categories=allowed)
    for c in NUMERIC_FEATURES:
        enc[c] = pd.to_numeric(enc[c], errors="coerce").astype(np.float32)
    return enc, enc


def compute_shap_matrix(
    task: TaskType,
    model_key: str,
    loader,
    clean_df: pd.DataFrame,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, pd.DataFrame, str]:
    """
    Compute exact TreeSHAP values matching the model's exact prediction pipeline.

    Returns:
      shap_values: (n_rows, n_features) float64
      base_values: (n_rows,) float64
      raw_outputs: (n_rows,) float64  [log-odds margin for classification; minutes for regression]
      display_df:  preprocessed DataFrame for plotting/labels
      explainer_method: transparent method description
    """
    meta = loader.metadata or {}
    model_input, display_df = _prepare_model_matrix(task, model_key, loader, clean_df)
    is_clf = task == "classification"

    if model_key == "catboost":
        raw_out = (
            loader.model.predict(model_input, prediction_type="RawFormulaVal")
            if is_clf
            else loader.model.predict(model_input)
        )
        raw_out = np.asarray(raw_out, dtype=np.float64).reshape(-1)
        vals = np.asarray(loader.model.get_feature_importance(model_input, type="ShapValues"), dtype=np.float64)
        shap_vals = vals[:, :-1]
        base_vals = vals[:, -1]
        method = "TreeSHAP via CatBoost native ShapValues"
    elif model_key == "xgboost":
        best_iter = meta.get("best_iteration")
        iter_range = (0, int(best_iter) + 1) if isinstance(best_iter, (int, float)) and best_iter >= 0 else None
        dm = xgb.DMatrix(model_input)
        booster = loader.model.get_booster()
        if iter_range is not None:
            raw_out = np.asarray(booster.predict(dm, output_margin=True, iteration_range=iter_range), dtype=np.float64).reshape(-1)
            contribs = np.asarray(booster.predict(dm, pred_contribs=True, iteration_range=iter_range), dtype=np.float64)
        else:
            raw_out = np.asarray(booster.predict(dm, output_margin=True), dtype=np.float64).reshape(-1)
            contribs = np.asarray(booster.predict(dm, pred_contribs=True), dtype=np.float64)
        shap_vals = contribs[:, :-1]
        base_vals = contribs[:, -1]
        method = "TreeSHAP via XGBoost exact pred_contribs"
    else:
        raw_out = (
            np.asarray(loader.model.predict(model_input, raw_score=True), dtype=np.float64).reshape(-1)
            if is_clf
            else np.asarray(loader.model.predict(model_input), dtype=np.float64).reshape(-1)
        )
        contribs = np.asarray(loader.model.predict(model_input, pred_contrib=True), dtype=np.float64)
        shap_vals = contribs[:, :-1]
        base_vals = contribs[:, -1]
        method = "TreeSHAP via LightGBM exact pred_contrib"

    return shap_vals, base_vals, raw_out, display_df, method


class ShapCoreService:
    """Shared registry, cache, and local explanation engine across all 6 trained models."""

    def cache_path(self, task: TaskType, model_key: str) -> Path:
        return SHAP_CACHE_DIR / f"{task}_{model_key}.json"

    def plot_path(self, task: TaskType, model_key: str, plot_name: str) -> Path:
        return SHAP_PLOTS_DIR / f"{task}_{model_key}_{plot_name}.png"

    def load_global_cache(self, task: TaskType, model_key: str) -> Optional[Dict[str, Any]]:
        loader = get_loader(task, model_key)
        if not loader.is_ready:
            return None
        path = self.cache_path(task, model_key)
        if not path.is_file():
            return None
        try:
            with path.open("r", encoding="utf-8") as f:
                cached = json.load(f)
            expected_ver = f"v{(loader.metadata or {}).get('version', '1.0')}"
            if cached.get("model_version") != expected_ver:
                return None  # Automatic model-version-aware cache invalidation
            return cached
        except Exception:
            return None

    def list_models_status(self) -> Dict[str, Any]:
        entries: List[Dict[str, Any]] = []
        for task in ("classification", "regression"):
            for key in VALID_MODEL_KEYS:
                loader = get_loader(task, key)  # type: ignore[arg-type]
                meta = loader.metadata or {}
                ver = f"v{meta.get('version', '1.0')}" if loader.is_ready else "—"
                cached = self.load_global_cache(task, key)  # type: ignore[arg-type]
                plots_available = [
                    p for p in ("importance_bar", "summary", "beeswarm", "dependence", "waterfall_sample")
                    if self.plot_path(task, key, p).is_file()  # type: ignore[arg-type]
                ]
                entries.append(
                    {
                        "task": task,
                        "model_key": key,
                        "model_name": meta.get("model_name", f"{key.title()}{'Classifier' if task == 'classification' else 'Regressor'}"),
                        "version": ver,
                        "model_loaded": loader.is_ready,
                        "global_cache_ready": cached is not None,
                        "sample_size": cached.get("sample_size") if cached else None,
                        "output_scale": "log-odds (margin) for Delayed class" if task == "classification" else "minutes (delay duration)",
                        "explainer_method": cached.get("explainer_method") if cached else "TreeSHAP (native exact)",
                        "plots_available": plots_available,
                        "computed_at_ist": cached.get("computed_at_ist") if cached else None,
                        "error": None if loader.is_ready else loader.load_error,
                    }
                )
        return {
            "total_models": len(entries),
            "ready_count": sum(1 for e in entries if e["model_loaded"] and e["global_cache_ready"]),
            "models": entries,
            "note": (
                "SHAP contribution values explain model behaviour only; they do NOT establish real-world physical causation. "
                "Classification explanations are on the log-odds (margin) scale; regression explanations are in minutes."
            ),
        }

    def explain_local(
        self,
        task: TaskType,
        model_key: str,
        payload: Dict[str, Any],
        top_k: int = 12,
    ) -> Dict[str, Any]:
        if not isinstance(payload, dict) or not payload:
            raise AppException(
                "Explanation payload must be a non-empty JSON object.",
                status_code=400,
                error_code="INVALID_EXPLANATION_INPUT",
            )
        loader = get_loader(task, model_key)
        if not loader.is_ready:
            raise ServiceNotConfiguredError(loader.load_error or f"{model_key} {task} model is not loaded.")

        meta = loader.metadata or {}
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
        shap_vals, base_vals, raw_out, _, method = compute_shap_matrix(task, model_key, loader, clean_df)
        sv = shap_vals[0]
        bv = float(base_vals[0])
        raw_val = float(raw_out[0])
        sum_sv = float(np.sum(sv))
        additivity_err = abs((bv + sum_sv) - raw_val)

        # Build feature contributions sorted by |SHAP|
        contribs: List[Dict[str, Any]] = []
        for idx, col in enumerate(FEATURE_COLUMNS):
            val = clean_df.iloc[0][col]
            val_fmt = val if isinstance(val, str) else round(float(val), 4)
            s_val = float(sv[idx])
            contribs.append(
                {
                    "feature": col,
                    "value": val_fmt,
                    "shap_value": round(s_val, 5),
                    "abs_shap": round(abs(s_val), 5),
                    "direction": "increases_delay" if s_val > 0 else ("decreases_delay" if s_val < 0 else "neutral"),
                }
            )
        contribs.sort(key=lambda x: x["abs_shap"], reverse=True)
        top_features = contribs[:top_k]
        positive_top = [c for c in contribs if c["shap_value"] > 0][:5]
        negative_top = [c for c in contribs if c["shap_value"] < 0][:5]

        # Generate waterfall + local contribution plots as base64 data URIs
        from app.services.shap_visualization_service import ShapVisualizationService

        viz = ShapVisualizationService()
        waterfall_b64 = viz.render_local_waterfall_b64(
            task=task,
            model_name=meta.get("model_name", model_key),
            base_value=bv,
            shap_values=sv,
            feature_values=[clean_df.iloc[0][c] for c in FEATURE_COLUMNS],
            feature_names=FEATURE_COLUMNS,
        )
        contrib_bar_b64 = viz.render_local_contribution_bar_b64(
            task=task,
            model_name=meta.get("model_name", model_key),
            top_features=top_features[:10],
        )

        now_utc = utc_now()
        out: Dict[str, Any] = {
            "success": True,
            "task": task,
            "model_key": model_key,
            "model_name": meta.get("model_name", model_key),
            "model_version": f"v{meta.get('version', '1.0')}",
            "explainer_method": method,
            "train_number": str(mapped.get("train_number", "—")),
            "base_value": round(bv, 5),
            "shap_sum": round(sum_sv, 5),
            "raw_model_output": round(raw_val, 5),
            "additivity_error": float(f"{additivity_err:.2e}"),
            "additivity_verified": additivity_err < 1e-2,
            "output_scale": "log-odds (margin) for Delayed class" if task == "classification" else "minutes (delay duration)",
            "unit": "log-odds" if task == "classification" else "minutes",
            "top_features": top_features,
            "positive_contributors": positive_top,
            "negative_contributors": negative_top,
            "imputed_feature_count": len(imputed),
            "waterfall_plot_data_uri": waterfall_b64,
            "contribution_bar_data_uri": contrib_bar_b64,
            "disclaimer": (
                "SHAP values explain how this trained model combined input features to reach its output. "
                "They do NOT prove that a feature physically caused a real-world railway delay."
            ),
            "timestamp": to_utc_iso(now_utc),
            "timestamp_ist": format_ist_datetime(now_utc),
            "timezone": IST_TIMEZONE_NAME,
        }

        if task == "classification":
            base_prob = _sigmoid(bv)
            final_prob = _sigmoid(raw_val)
            out["predicted_class"] = "Delayed" if final_prob >= 0.5 else "On Time"
            out["base_probability_pct"] = round(base_prob * 100, 2)
            out["final_probability_pct"] = round(final_prob * 100, 2)
            out["is_calibrated_probability"] = False
            top_pos_txt = positive_top[0]["feature"] if positive_top else "no dominant feature"
            out["summary"] = (
                f"Starting from a baseline Delayed log-odds of {bv:+.3f} ({base_prob*100:.1f}% raw prob), "
                f"'{top_pos_txt}' contributed most strongly toward higher model-predicted delay risk, "
                f"yielding final output {raw_val:+.3f} ({final_prob*100:.1f}% raw prob, {out['predicted_class']})."
            )
        else:
            clamped_pred = max(0.0, raw_val)
            out["predicted_delay_minutes"] = round(clamped_pred, 1)
            out["baseline_delay_minutes"] = round(bv, 1)
            top_pos_txt = positive_top[0]["feature"] if positive_top else "no dominant feature"
            out["summary"] = (
                f"Starting from a baseline prediction of {bv:.1f} min, "
                f"'{top_pos_txt}' pushed the model's estimated delay highest, "
                f"yielding a final estimate of {clamped_pred:.1f} minutes."
            )

        return out

    def get_comparison_importance(self, task: TaskType, top_n: int = 12) -> Dict[str, Any]:
        """Compare mean |SHAP| feature rankings strictly within one task (never mixes clf & reg scales)."""
        per_model: Dict[str, Dict[str, float]] = {}
        sample_info: Dict[str, Any] = {}
        feature_scores: Dict[str, float] = {}

        for key in VALID_MODEL_KEYS:
            cached = self.load_global_cache(task, key)  # type: ignore[arg-type]
            if not cached:
                continue
            sample_info[key] = {
                "sample_size": cached.get("sample_size"),
                "model_version": cached.get("model_version"),
                "output_scale": cached.get("output_scale"),
            }
            imap = {item["feature"]: float(item["mean_abs_shap"]) for item in cached.get("feature_importance", [])}
            per_model[key] = imap
            for f, v in imap.items():
                feature_scores[f] = feature_scores.get(f, 0.0) + v

        if not per_model:
            return {"available": False, "task": task, "rows": [], "sample_info": {}}

        ranked_features = [f for f, _ in sorted(feature_scores.items(), key=lambda x: x[1], reverse=True)[:top_n]]
        rows = []
        for f in ranked_features:
            rows.append(
                {
                    "feature": f,
                    "catboost": round(per_model.get("catboost", {}).get(f, 0.0), 4),
                    "xgboost": round(per_model.get("xgboost", {}).get(f, 0.0), 4),
                    "lightgbm": round(per_model.get("lightgbm", {}).get(f, 0.0), 4),
                }
            )
        return {
            "available": True,
            "task": task,
            "unit": "mean |SHAP| (log-odds)" if task == "classification" else "mean |SHAP| (minutes)",
            "rows": rows,
            "sample_info": sample_info,
            "note": (
                "Feature importance differs across algorithms because CatBoost (symmetric trees), "
                "XGBoost (depth-wise hist), and LightGBM (leaf-wise native categoricals) split features differently. "
                "Do not interpret SHAP importance as proof of physical causation."
            ),
        }
