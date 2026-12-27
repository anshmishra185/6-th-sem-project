from __future__ import annotations

import json
import pickle
from pathlib import Path
from threading import Lock
from typing import Any, Dict, Optional

import numpy as np

from app.core.logging import logger
from app.ml.lightgbm.model_loader import get_lightgbm_loader
from app.ml.model_loader import get_model_loader
from app.ml.xgboost.model_loader import get_xgboost_loader

CALIBRATORS_DIR = Path(__file__).resolve().parent.parent.parent / "trained_models" / "calibrators"
PLOTS_DIR = CALIBRATORS_DIR / "plots"


def _clf_loader(model_key: str):
    return {
        "catboost": get_model_loader(),
        "xgboost": get_xgboost_loader(),
        "lightgbm": get_lightgbm_loader(),
    }[model_key]


class CalibrationService:
    """Loads separately saved classification probability calibrators (Platt / Isotonic)."""

    _lock = Lock()
    _cache: Dict[str, Optional[Dict[str, Any]]] = {}
    _meta_cache: Optional[Dict[str, Any]] = None

    def load_metadata(self, force: bool = False) -> Optional[Dict[str, Any]]:
        path = CALIBRATORS_DIR / "reliability_metadata.json"
        if not path.is_file():
            return None
        with self._lock:
            if self._meta_cache is not None and not force:
                return self._meta_cache
            with path.open("r", encoding="utf-8") as f:
                self._meta_cache = json.load(f)
            return self._meta_cache

    def get_calibrator(self, model_key: str) -> Optional[Dict[str, Any]]:
        key = model_key.lower()
        loader = _clf_loader(key)
        if not loader.is_ready:
            return None
        expected_ver = f"v{(loader.metadata or {}).get('version', '1.0')}"
        with self._lock:
            cached = self._cache.get(key)
            if cached is not None and cached.get("model_version") == expected_ver:
                return cached
            pkl_path = CALIBRATORS_DIR / f"{key}_calibrator.pkl"
            if not pkl_path.is_file():
                self._cache[key] = None
                return None
            try:
                with pkl_path.open("rb") as f:
                    obj = pickle.load(f)
                if obj.get("model_version") != expected_ver:
                    return None
                self._cache[key] = obj
                return obj
            except Exception as exc:
                logger.warning("Failed loading calibrator for %s: %s", key, exc)
                self._cache[key] = None
                return None

    def calibrate_probability(self, model_key: str, raw_prob: float) -> Optional[float]:
        cal = self.get_calibrator(model_key)
        if cal is None:
            return None
        p = float(np.clip(raw_prob, 1e-6, 1.0 - 1e-6))
        if cal["method"] == "platt_sigmoid":
            logit = np.array([[np.log(p / (1.0 - p))]], dtype=np.float64)
            out = float(cal["estimator"].predict_proba(logit)[0, 1])
        else:
            out = float(cal["estimator"].predict(np.array([p], dtype=np.float64))[0])
        return round(float(np.clip(out, 0.0, 1.0)), 4)

    def get_model_calibration_info(self, model_key: str) -> Optional[Dict[str, Any]]:
        meta = self.load_metadata()
        if not meta:
            return None
        return (meta.get("classification") or {}).get(model_key.lower())

    def get_classification_comparison(self) -> Dict[str, Any]:
        meta = self.load_metadata()
        if not meta:
            return {"available": False, "models": [], "message": "Calibration metadata not generated yet."}
        clf_map = meta.get("classification") or {}
        models = [clf_map[k] for k in ("catboost", "xgboost", "lightgbm") if k in clf_map]
        if not models:
            return {"available": False, "models": [], "message": "No classification calibration records available."}
        leaders = {
            "brier_score": min(models, key=lambda m: float(m["calibrated_metrics"]["brier_score"]))["display_name"],
            "log_loss": min(models, key=lambda m: float(m["calibrated_metrics"]["log_loss"]))["display_name"],
            "ece": min(models, key=lambda m: float(m["calibrated_metrics"]["ece"]))["display_name"],
            "roc_auc": max(models, key=lambda m: float(m["calibrated_metrics"]["roc_auc"]))["display_name"],
        }
        return {
            "available": True,
            "calibration_split": meta.get("calibration_split"),
            "test_split": meta.get("test_split"),
            "models": models,
            "metric_leaders": leaders,
            "generated_at_ist": meta.get("generated_at_ist"),
        }
