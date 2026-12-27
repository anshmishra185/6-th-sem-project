"""
RailAI 2.0 — Phase 2: Independent Multi-Model Delay Duration Regression Training Script.

Trains and evaluates three independent regression models on the exact same
chronological split and 40 pre-departure features (zero target leakage):
  1. CatBoostRegressor   -> backend/trained_models/catboost_regressor.cbm
  2. XGBoostRegressor    -> backend/trained_models/xgboost_regressor.json (+ encoder)
  3. LightGBMRegressor   -> backend/trained_models/lightgbm_regressor.txt

STRICT SAFEGUARDS:
  - Never touches or overwrites any existing classification model files.
  - Excludes journey_id, departure_date, primary_delay_cause, is_delayed, and delay_minutes from inputs.
  - Fits all imputation defaults, encoders, and category levels strictly on TRAIN (2018-2022).
  - Evaluates all 3 regressors on the exact same held-out 2024 test set (all 214,247 rows).

Usage:
  cd backend
  python scripts/train_regressors.py
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool
from lightgbm import LGBMRegressor, early_stopping
from sklearn.metrics import mean_absolute_error, median_absolute_error, r2_score, root_mean_squared_error
from sklearn.preprocessing import OrdinalEncoder
from xgboost import XGBRegressor

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.timezone_utils import to_utc_iso, utc_now
from app.ml.preprocessing import (
    CATEGORICAL_FEATURES,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    compute_training_defaults,
    compute_zone_lookup,
    preprocess_dataframe,
)

TARGET_COLUMN = "delay_minutes"
EXCLUDED_LEAKAGE_COLUMNS = [
    "journey_id",
    "departure_date",
    "primary_delay_cause",
    "is_delayed",     # TARGET-DERIVED BINARY LABEL — strictly excluded!
    "delay_minutes",  # REGRESSION TARGET itself
]

MODELS_DIR = BACKEND_DIR / "trained_models"
TRAIN_ROWS_CAP = 250_000
VAL_ROWS_CAP = 60_000
SCATTER_SAMPLE_COUNT = 180


def _compute_metrics(y_true: np.ndarray, y_pred_raw: np.ndarray) -> Tuple[Dict[str, Any], np.ndarray]:
    y_pred = np.clip(y_pred_raw, 0.0, None)
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(root_mean_squared_error(y_true, y_pred))
    r2 = float(r2_score(y_true, y_pred))
    med_ae = float(median_absolute_error(y_true, y_pred))
    abs_err = np.abs(y_true - y_pred)
    metrics = {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "r2": round(r2, 4),
        "median_ae": round(med_ae, 3),
        "mean_actual": round(float(np.mean(y_true)), 2),
        "mean_predicted": round(float(np.mean(y_pred)), 2),
        "within_15m_pct": round(float(np.mean(abs_err <= 15.0) * 100), 2),
        "within_30m_pct": round(float(np.mean(abs_err <= 30.0) * 100), 2),
        "within_60m_pct": round(float(np.mean(abs_err <= 60.0) * 100), 2),
        "over_60m_pct": round(float(np.mean(abs_err > 60.0) * 100), 2),
    }
    return metrics, y_pred


def _build_diagnostics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, Any]:
    """Build compact JSON-serializable actual-vs-predicted scatter & residual histogram from real held-out test rows."""
    n = len(y_true)
    step = max(1, n // SCATTER_SAMPLE_COUNT)
    idx = np.arange(0, n, step)[:SCATTER_SAMPLE_COUNT]
    scatter = [
        {
            "actual": round(float(y_true[i]), 1),
            "predicted": round(float(y_pred[i]), 1),
            "residual": round(float(y_true[i] - y_pred[i]), 1),
        }
        for i in idx
    ]

    residuals = y_true - y_pred  # positive = under-predicted delay
    edges = [-200, -100, -60, -40, -20, -10, 0, 10, 20, 40, 60, 100, 200]
    counts, bin_edges = np.histogram(residuals, bins=edges)
    labels = [f"{int(bin_edges[i])} to {int(bin_edges[i + 1])}m" for i in range(len(counts))]
    residual_histogram = [
        {
            "bin": labels[i],
            "count": int(counts[i]),
            "pct": round(float(counts[i] / n * 100), 2),
        }
        for i in range(len(counts))
    ]
    return {
        "actual_vs_predicted_sample": scatter,
        "residual_histogram": residual_histogram,
        "residual_stats": {
            "mean": round(float(np.mean(residuals)), 3),
            "std": round(float(np.std(residuals)), 3),
            "median": round(float(np.median(residuals)), 3),
            "p05": round(float(np.percentile(residuals, 5)), 2),
            "p95": round(float(np.percentile(residuals, 95)), 2),
        },
        "error_buckets": [
            {"bucket": "0–15 min error", "pct": round(float(np.mean(np.abs(residuals) <= 15.0) * 100), 2)},
            {"bucket": "16–30 min error", "pct": round(float(np.mean((np.abs(residuals) > 15.0) & (np.abs(residuals) <= 30.0)) * 100), 2)},
            {"bucket": "31–60 min error", "pct": round(float(np.mean((np.abs(residuals) > 30.0) & (np.abs(residuals) <= 60.0)) * 100), 2)},
            {"bucket": ">60 min error", "pct": round(float(np.mean(np.abs(residuals) > 60.0) * 100), 2)},
        ],
    }


def _save_json(path: Path, data: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def _feature_schema_payload(model_name: str, defaults: Dict[str, Any], cat_levels: Dict[str, List[str]]) -> Dict[str, Any]:
    return {
        "model_name": model_name,
        "version": "1.0",
        "task": "regression",
        "target_column": TARGET_COLUMN,
        "target_unit": "minutes",
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_LEAKAGE_COLUMNS,
        "feature_count": len(FEATURE_COLUMNS),
        "training_feature_defaults": defaults,
        "category_levels": cat_levels,
    }


def main() -> None:
    settings = get_settings()
    train_csv = settings.train_csv_path
    if not train_csv.is_file():
        raise FileNotFoundError(f"Training CSV not found: {train_csv}")

    print(f"Loading dataset: {train_csv}")
    t_load = time.perf_counter()
    usecols = list(dict.fromkeys(FEATURE_COLUMNS + ["departure_date", "year", TARGET_COLUMN]))
    df = pd.read_csv(train_csv, usecols=usecols)
    print(f"Loaded {len(df):,} rows in {time.perf_counter() - t_load:.2f}s")

    # Validate regression target strictly
    if TARGET_COLUMN not in df.columns:
        raise ValueError(f"Missing regression target column '{TARGET_COLUMN}'")
    if df[TARGET_COLUMN].isna().any():
        raise ValueError(f"Target column '{TARGET_COLUMN}' contains nulls")
    if (df[TARGET_COLUMN] < 0).any():
        raise ValueError(f"Target column '{TARGET_COLUMN}' contains negative values")

    # Exact chronological split matching Phase 1 classification models
    df_train_full = df[df["year"] <= 2022].sort_values("departure_date").reset_index(drop=True)
    df_val_full = df[df["year"] == 2023].sort_values("departure_date").reset_index(drop=True)
    df_test_full = df[df["year"] == 2024].sort_values("departure_date").reset_index(drop=True)

    df_train = df_train_full.tail(TRAIN_ROWS_CAP).reset_index(drop=True)
    df_val = df_val_full.tail(VAL_ROWS_CAP).reset_index(drop=True)
    df_test = df_test_full.reset_index(drop=True)

    print(
        f"Chronological splits — Train (2018-2022 tail): {len(df_train):,}, "
        f"Val (2023 tail): {len(df_val):,}, Test (full 2024): {len(df_test):,}"
    )

    # Fit defaults & zone lookup STRICTLY on training data
    defaults = compute_training_defaults(df_train)
    zone_lookup = compute_zone_lookup(df_train)
    X_train_clean = preprocess_dataframe(df_train[FEATURE_COLUMNS], defaults)
    X_val_clean = preprocess_dataframe(df_val[FEATURE_COLUMNS], defaults)
    X_test_clean = preprocess_dataframe(df_test[FEATURE_COLUMNS], defaults)

    y_train = df_train[TARGET_COLUMN].astype(float).to_numpy()
    y_val = df_val[TARGET_COLUMN].astype(float).to_numpy()
    y_test = df_test[TARGET_COLUMN].astype(float).to_numpy()

    cat_levels: Dict[str, List[str]] = {
        col: sorted(X_train_clean[col].astype(str).unique().tolist())
        for col in CATEGORICAL_FEATURES
    }

    dataset_info = {
        "source_file": "ir_train.csv",
        "total_csv_rows": int(len(df)),
        "train_rows_used": int(len(df_train)),
        "val_rows_used": int(len(df_val)),
        "test_rows_used": int(len(df_test)),
        "split_strategy": "Chronological (Train: 2018–2022 tail 250k, Val: 2023 tail 60k, Test: full 2024 214,247)",
        "target_stats_full_csv": {
            "min": float(df[TARGET_COLUMN].min()),
            "max": float(df[TARGET_COLUMN].max()),
            "mean": round(float(df[TARGET_COLUMN].mean()), 2),
            "median": float(df[TARGET_COLUMN].median()),
            "std": round(float(df[TARGET_COLUMN].std()), 2),
            "zero_count": int((df[TARGET_COLUMN] == 0).sum()),
        },
        "target_stats_test_2024": {
            "min": float(y_test.min()),
            "max": float(y_test.max()),
            "mean": round(float(y_test.mean()), 2),
            "median": float(np.median(y_test)),
            "std": round(float(y_test.std()), 2),
        },
    }

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    comparison_rows: List[Dict[str, Any]] = []

    # ------------------------------------------------------------------
    # 1. CatBoost Regressor
    # ------------------------------------------------------------------
    print("\n[1/3] Training CatBoostRegressor...")
    cb_params = {
        "loss_function": "RMSE",
        "eval_metric": "RMSE",
        "iterations": 1000,
        "learning_rate": 0.06,
        "depth": 6,
        "random_seed": 42,
        "early_stopping_rounds": 60,
        "verbose": 200,
    }
    train_pool = Pool(X_train_clean, y_train, cat_features=CATEGORICAL_FEATURES)
    val_pool = Pool(X_val_clean, y_val, cat_features=CATEGORICAL_FEATURES)
    test_pool = Pool(X_test_clean, y_test, cat_features=CATEGORICAL_FEATURES)

    cb_model = CatBoostRegressor(**cb_params)
    t0 = time.perf_counter()
    cb_model.fit(train_pool, eval_set=val_pool, use_best_model=True)
    cb_train_sec = round(time.perf_counter() - t0, 2)

    cb_tr_metrics, _ = _compute_metrics(y_train, cb_model.predict(train_pool))
    cb_val_metrics, _ = _compute_metrics(y_val, cb_model.predict(val_pool))
    t_inf = time.perf_counter()
    cb_test_raw = cb_model.predict(test_pool)
    cb_inf_ms = round((time.perf_counter() - t_inf) * 1000, 1)
    cb_test_metrics, cb_test_pred = _compute_metrics(y_test, cb_test_raw)
    cb_diag = _build_diagnostics(y_test, cb_test_pred)
    cb_imp = sorted(
        [
            {"feature": f, "importance": round(float(imp), 4)}
            for f, imp in zip(FEATURE_COLUMNS, cb_model.get_feature_importance())
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )[:15]

    cb_model.save_model(str(MODELS_DIR / "catboost_regressor.cbm"))
    _save_json(
        MODELS_DIR / "catboost_regression_feature_schema.json",
        _feature_schema_payload("CatBoostRegressor", defaults, cat_levels),
    )
    cb_meta = {
        "model_key": "catboost",
        "model_name": "CatBoostRegressor",
        "version": "1.0",
        "task": "regression",
        "target_column": TARGET_COLUMN,
        "target_unit": "minutes",
        "trained_at": to_utc_iso(utc_now()),
        "training_time_seconds": cb_train_sec,
        "batch_inference_ms_214k": cb_inf_ms,
        "best_iteration": int(cb_model.get_best_iteration() or cb_params["iterations"]),
        "hyperparameters": cb_params,
        "dataset": dataset_info,
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_LEAKAGE_COLUMNS,
        "training_feature_defaults": defaults,
        "zone_lookup": zone_lookup,
        "train_metrics": cb_tr_metrics,
        "validation_metrics": cb_val_metrics,
        "test_metrics": cb_test_metrics,
        "diagnostics": cb_diag,
        "feature_importance": cb_imp,
        "notes": "Trained independently on pre-departure features only; is_delayed and primary_delay_cause excluded.",
    }
    _save_json(MODELS_DIR / "catboost_regression_metadata.json", cb_meta)
    comparison_rows.append({"model_key": "catboost", "model": "CatBoostRegressor v1.0", **cb_test_metrics, "batch_inference_ms_214k": cb_inf_ms, "training_time_seconds": cb_train_sec})
    print(f"CatBoostRegressor 2024 Test: MAE={cb_test_metrics['mae']}, RMSE={cb_test_metrics['rmse']}, R2={cb_test_metrics['r2']}, inf={cb_inf_ms}ms")

    # ------------------------------------------------------------------
    # 2. XGBoost Regressor
    # ------------------------------------------------------------------
    print("\n[2/3] Training XGBoostRegressor...")
    encoder = OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1, dtype=np.float32)
    X_train_xgb = X_train_clean.copy()
    X_val_xgb = X_val_clean.copy()
    X_test_xgb = X_test_clean.copy()

    X_train_xgb[CATEGORICAL_FEATURES] = encoder.fit_transform(X_train_clean[CATEGORICAL_FEATURES].astype(str))
    X_val_xgb[CATEGORICAL_FEATURES] = encoder.transform(X_val_clean[CATEGORICAL_FEATURES].astype(str))
    X_test_xgb[CATEGORICAL_FEATURES] = encoder.transform(X_test_clean[CATEGORICAL_FEATURES].astype(str))

    for frame in (X_train_xgb, X_val_xgb, X_test_xgb):
        for col in FEATURE_COLUMNS:
            frame[col] = frame[col].astype(np.float32)

    xgb_params = {
        "objective": "reg:squarederror",
        "eval_metric": "rmse",
        "n_estimators": 1000,
        "learning_rate": 0.05,
        "max_depth": 6,
        "subsample": 0.8,
        "colsample_bytree": 0.8,
        "min_child_weight": 5,
        "reg_alpha": 0.1,
        "reg_lambda": 1.0,
        "tree_method": "hist",
        "early_stopping_rounds": 50,
        "random_state": 42,
        "n_jobs": -1,
    }
    xgb_model = XGBRegressor(**xgb_params)
    t0 = time.perf_counter()
    xgb_model.fit(X_train_xgb, y_train, eval_set=[(X_val_xgb, y_val)], verbose=200)
    xgb_train_sec = round(time.perf_counter() - t0, 2)

    xgb_tr_metrics, _ = _compute_metrics(y_train, xgb_model.predict(X_train_xgb))
    xgb_val_metrics, _ = _compute_metrics(y_val, xgb_model.predict(X_val_xgb))
    t_inf = time.perf_counter()
    xgb_test_raw = xgb_model.predict(X_test_xgb)
    xgb_inf_ms = round((time.perf_counter() - t_inf) * 1000, 1)
    xgb_test_metrics, xgb_test_pred = _compute_metrics(y_test, xgb_test_raw)
    xgb_diag = _build_diagnostics(y_test, xgb_test_pred)
    xgb_imp = sorted(
        [
            {"feature": f, "importance": round(float(imp), 4)}
            for f, imp in zip(FEATURE_COLUMNS, xgb_model.feature_importances_)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )[:15]

    xgb_model.save_model(str(MODELS_DIR / "xgboost_regressor.json"))
    joblib.dump(encoder, MODELS_DIR / "xgboost_regression_encoder.joblib")
    _save_json(
        MODELS_DIR / "xgboost_regression_feature_schema.json",
        _feature_schema_payload("XGBoostRegressor", defaults, cat_levels),
    )
    xgb_meta = {
        "model_key": "xgboost",
        "model_name": "XGBoostRegressor",
        "version": "1.0",
        "task": "regression",
        "target_column": TARGET_COLUMN,
        "target_unit": "minutes",
        "trained_at": to_utc_iso(utc_now()),
        "training_time_seconds": xgb_train_sec,
        "batch_inference_ms_214k": xgb_inf_ms,
        "best_iteration": int(xgb_model.best_iteration),
        "hyperparameters": xgb_params,
        "dataset": dataset_info,
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_LEAKAGE_COLUMNS,
        "training_feature_defaults": defaults,
        "zone_lookup": zone_lookup,
        "train_metrics": xgb_tr_metrics,
        "validation_metrics": xgb_val_metrics,
        "test_metrics": xgb_test_metrics,
        "diagnostics": xgb_diag,
        "feature_importance": xgb_imp,
        "notes": "Trained independently using OrdinalEncoder fitted strictly on TRAIN (2018-2022).",
    }
    _save_json(MODELS_DIR / "xgboost_regression_metadata.json", xgb_meta)
    comparison_rows.append({"model_key": "xgboost", "model": "XGBoostRegressor v1.0", **xgb_test_metrics, "batch_inference_ms_214k": xgb_inf_ms, "training_time_seconds": xgb_train_sec})
    print(f"XGBoostRegressor 2024 Test: MAE={xgb_test_metrics['mae']}, RMSE={xgb_test_metrics['rmse']}, R2={xgb_test_metrics['r2']}, inf={xgb_inf_ms}ms")

    # ------------------------------------------------------------------
    # 3. LightGBM Regressor
    # ------------------------------------------------------------------
    print("\n[3/3] Training LightGBMRegressor...")
    def _to_lgb_frame(clean_df: pd.DataFrame) -> pd.DataFrame:
        out = clean_df.copy()
        for col in CATEGORICAL_FEATURES:
            allowed = cat_levels[col]
            allowed_set = set(allowed)
            s = out[col].astype(str).where(out[col].astype(str).isin(allowed_set), pd.NA)
            out[col] = pd.Categorical(s, categories=allowed)
        for col in NUMERIC_FEATURES:
            out[col] = pd.to_numeric(out[col], errors="coerce").astype(np.float32)
        return out

    X_train_lgb = _to_lgb_frame(X_train_clean)
    X_val_lgb = _to_lgb_frame(X_val_clean)
    X_test_lgb = _to_lgb_frame(X_test_clean)

    lgb_params = {
        "objective": "regression",
        "metric": "rmse",
        "n_estimators": 1000,
        "learning_rate": 0.05,
        "num_leaves": 63,
        "subsample": 0.8,
        "subsample_freq": 1,
        "colsample_bytree": 0.8,
        "min_child_samples": 40,
        "reg_alpha": 0.1,
        "reg_lambda": 1.0,
        "random_state": 42,
        "n_jobs": -1,
        "verbose": -1,
    }
    lgb_model = LGBMRegressor(**lgb_params)
    t0 = time.perf_counter()
    lgb_model.fit(
        X_train_lgb,
        y_train,
        eval_set=[(X_val_lgb, y_val)],
        categorical_feature=CATEGORICAL_FEATURES,
        callbacks=[early_stopping(stopping_rounds=50, verbose=False)],
    )
    lgb_train_sec = round(time.perf_counter() - t0, 2)

    lgb_tr_metrics, _ = _compute_metrics(y_train, lgb_model.predict(X_train_lgb))
    lgb_val_metrics, _ = _compute_metrics(y_val, lgb_model.predict(X_val_lgb))
    t_inf = time.perf_counter()
    lgb_test_raw = lgb_model.predict(X_test_lgb)
    lgb_inf_ms = round((time.perf_counter() - t_inf) * 1000, 1)
    lgb_test_metrics, lgb_test_pred = _compute_metrics(y_test, lgb_test_raw)
    lgb_diag = _build_diagnostics(y_test, lgb_test_pred)
    lgb_imp = sorted(
        [
            {"feature": f, "importance": round(float(imp), 4)}
            for f, imp in zip(FEATURE_COLUMNS, lgb_model.feature_importances_)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )[:15]

    lgb_model.booster_.save_model(str(MODELS_DIR / "lightgbm_regressor.txt"))
    _save_json(
        MODELS_DIR / "lightgbm_regression_feature_schema.json",
        _feature_schema_payload("LightGBMRegressor", defaults, cat_levels),
    )
    lgb_meta = {
        "model_key": "lightgbm",
        "model_name": "LightGBMRegressor",
        "version": "1.0",
        "task": "regression",
        "target_column": TARGET_COLUMN,
        "target_unit": "minutes",
        "trained_at": to_utc_iso(utc_now()),
        "training_time_seconds": lgb_train_sec,
        "batch_inference_ms_214k": lgb_inf_ms,
        "best_iteration": int(lgb_model.best_iteration_ or lgb_params["n_estimators"]),
        "hyperparameters": lgb_params,
        "dataset": dataset_info,
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_LEAKAGE_COLUMNS,
        "training_feature_defaults": defaults,
        "zone_lookup": zone_lookup,
        "category_levels": cat_levels,
        "train_metrics": lgb_tr_metrics,
        "validation_metrics": lgb_val_metrics,
        "test_metrics": lgb_test_metrics,
        "diagnostics": lgb_diag,
        "feature_importance": lgb_imp,
        "three_model_comparison_2024": comparison_rows + [
            {"model_key": "lightgbm", "model": "LightGBMRegressor v1.0", **lgb_test_metrics, "batch_inference_ms_214k": lgb_inf_ms, "training_time_seconds": lgb_train_sec}
        ],
        "notes": "Trained independently using native LightGBM categorical handling fitted strictly on TRAIN (2018-2022).",
    }
    _save_json(MODELS_DIR / "lightgbm_regression_metadata.json", lgb_meta)
    comparison_rows.append({"model_key": "lightgbm", "model": "LightGBMRegressor v1.0", **lgb_test_metrics, "batch_inference_ms_214k": lgb_inf_ms, "training_time_seconds": lgb_train_sec})
    print(f"LightGBMRegressor 2024 Test: MAE={lgb_test_metrics['mae']}, RMSE={lgb_test_metrics['rmse']}, R2={lgb_test_metrics['r2']}, inf={lgb_inf_ms}ms")

    print("\n=== SUMMARY (HELD-OUT 2024, n = 214,247) ===")
    print(json.dumps(comparison_rows, indent=2))


if __name__ == "__main__":
    main()
