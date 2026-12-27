"""
RailAI 2.0 — Precompute Global SHAP Cache & Plots for ALL 6 Trained Models.

Computes exact TreeSHAP values on a deterministic, representative held-out 2024
sample (n = 500 journeys, evenly sampled chronologically across 2024) for:
  Classification (log-odds / margin scale for Delayed class):
    - CatBoostClassifier v1.0
    - XGBoostClassifier v1.0
    - LightGBMClassifier v1.0
  Regression (minutes scale for delay_minutes):
    - CatBoostRegressor v1.0
    - XGBoostRegressor v1.0
    - LightGBMRegressor v1.0

Saves:
  backend/trained_models/shap_cache/{task}_{model_key}.json
  backend/trained_models/shap_cache/plots/{task}_{model_key}_{plot}.png

Usage:
  cd backend
  python scripts/precompute_shap_global.py
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.preprocessing import FEATURE_COLUMNS, preprocess_dataframe
from app.services.shap_service import (
    SHAP_CACHE_DIR,
    SHAP_PLOTS_DIR,
    VALID_MODEL_KEYS,
    compute_shap_matrix,
    get_loader,
)
from app.services.shap_visualization_service import ShapVisualizationService

SAMPLE_SIZE = 500


def main() -> None:
    settings = get_settings()
    csv_path = settings.train_csv_path
    if not csv_path.is_file():
        raise FileNotFoundError(f"Dataset CSV not found: {csv_path}")

    print(f"Loading 2024 held-out test records from {csv_path}...")
    usecols = list(dict.fromkeys(FEATURE_COLUMNS + ["departure_date", "year", "is_delayed", "delay_minutes"]))
    df = pd.read_csv(csv_path, usecols=usecols)
    df_2024 = df[df["year"] == 2024].sort_values("departure_date").reset_index(drop=True)
    step = max(1, len(df_2024) // SAMPLE_SIZE)
    sample_df = df_2024.iloc[::step].head(SAMPLE_SIZE).reset_index(drop=True)
    print(f"Selected deterministic chronological 2024 sample: {len(sample_df)} rows (out of {len(df_2024):,})")

    SHAP_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    SHAP_PLOTS_DIR.mkdir(parents=True, exist_ok=True)
    viz = ShapVisualizationService()

    for task in ("classification", "regression"):
        for model_key in VALID_MODEL_KEYS:
            t0 = time.perf_counter()
            loader = get_loader(task, model_key)  # type: ignore[arg-type]
            if not loader.is_ready:
                print(f"[SKIP] {task}/{model_key}: model not loaded")
                continue

            meta = loader.metadata or {}
            defaults = meta.get("training_feature_defaults", {})
            clean_df = preprocess_dataframe(sample_df[FEATURE_COLUMNS], defaults)

            shap_vals, base_vals, raw_out, display_df, method = compute_shap_matrix(
                task, model_key, loader, clean_df  # type: ignore[arg-type]
            )
            add_errs = np.abs((base_vals + np.sum(shap_vals, axis=1)) - raw_out)
            max_add_err = float(np.max(add_errs))
            mean_add_err = float(np.mean(add_errs))

            mean_abs = np.mean(np.abs(shap_vals), axis=0)
            mean_signed = np.mean(shap_vals, axis=0)
            order = np.argsort(mean_abs)[::-1]

            feature_importance: List[Dict[str, Any]] = [
                {
                    "rank": rank + 1,
                    "feature": FEATURE_COLUMNS[int(idx)],
                    "mean_abs_shap": round(float(mean_abs[int(idx)]), 5),
                    "mean_shap": round(float(mean_signed[int(idx)]), 5),
                }
                for rank, idx in enumerate(order)
            ]

            saved_plots = viz.save_global_plots(
                out_dir=SHAP_PLOTS_DIR,
                task=task,
                model_key=model_key,
                model_name=meta.get("model_name", model_key),
                shap_values=shap_vals,
                base_values=base_vals,
                display_df=clean_df,
                feature_names=FEATURE_COLUMNS,
            )

            now_utc = utc_now()
            payload = {
                "task": task,
                "model_key": model_key,
                "model_name": meta.get("model_name", model_key),
                "model_version": f"v{meta.get('version', '1.0')}",
                "explainer_method": method,
                "output_scale": (
                    "log-odds (margin) for Delayed class"
                    if task == "classification"
                    else "minutes (delay duration)"
                ),
                "unit": "log-odds" if task == "classification" else "minutes",
                "sample_size": int(len(sample_df)),
                "sampling_method": (
                    f"Deterministic evenly spaced chronological sample across all {len(df_2024):,} "
                    f"held-out 2024 journeys (n={len(sample_df)})."
                ),
                "mean_base_value": round(float(np.mean(base_vals)), 5),
                "max_additivity_error": float(f"{max_add_err:.2e}"),
                "mean_additivity_error": float(f"{mean_add_err:.2e}"),
                "additivity_verified": bool(max_add_err < 1e-2),
                "feature_importance": feature_importance,
                "plots_available": saved_plots,
                "computed_at": to_utc_iso(now_utc),
                "computed_at_ist": format_ist_datetime(now_utc),
                "timezone": IST_TIMEZONE_NAME,
                "elapsed_seconds": round(time.perf_counter() - t0, 2),
                "disclaimer": (
                    "SHAP values explain model behaviour on the configured output scale. "
                    "They do NOT establish real-world physical causation of railway delays."
                ),
            }

            out_json = SHAP_CACHE_DIR / f"{task}_{model_key}.json"
            with out_json.open("w", encoding="utf-8") as f:
                json.dump(payload, f, indent=2)

            print(
                f"[OK] {task:14s} | {model_key:8s} | top1={feature_importance[0]['feature']:28s} "
                f"| mean|SHAP|={feature_importance[0]['mean_abs_shap']:.4f} | max_add_err={max_add_err:.2e} "
                f"| plots={len(saved_plots)} | {payload['elapsed_seconds']}s"
            )

    print("\nGlobal SHAP precomputation completed for all available models.")


if __name__ == "__main__":
    main()
