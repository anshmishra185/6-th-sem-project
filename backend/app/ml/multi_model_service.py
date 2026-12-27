from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, ServiceNotConfiguredError
from app.core.logging import logger
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso, utc_now
from app.ml.inference_service import CatBoostInferenceService
from app.ml.lightgbm.inference_service import LightGBMInferenceService
from app.ml.lightgbm.model_loader import get_lightgbm_loader
from app.ml.model_loader import get_model_loader
from app.ml.xgboost.inference_service import XGBoostInferenceService
from app.ml.xgboost.model_loader import get_xgboost_loader

SUPPORTED_CRITERIA = {
    "balanced": "Weighted score: 40% ROC-AUC + 40% F1-score + 20% normalized batch inference speed (excludes unavailable/unvalidated models; never accuracy alone).",
    "roc_auc": "Highest verified held-out 2024 ROC-AUC across loaded models.",
    "f1_score": "Highest verified held-out 2024 F1-score across loaded models.",
    "speed": "Lowest measured batch inference latency on the 214,247-row held-out 2024 test set.",
}


def _model_registry_specs():
    return [
        ("catboost", "CatBoost", get_model_loader(), CatBoostInferenceService),
        ("xgboost", "XGBoost", get_xgboost_loader(), XGBoostInferenceService),
        ("lightgbm", "LightGBM", get_lightgbm_loader(), LightGBMInferenceService),
    ]


class MultiModelService:
    """Unified coordinator over CatBoost, XGBoost & LightGBM (isolated pipelines, zero mixing)."""

    def list_models_detailed(self) -> List[Dict[str, Any]]:
        entries: List[Dict[str, Any]] = []
        # Unified head-to-head evaluation recorded on the exact same 214,247 held-out 2024 rows
        unified_cmp = (get_lightgbm_loader().metadata or {}).get("three_model_comparison_2024") or []

        for key, family, loader, _ in _model_registry_specs():
            ready = loader.is_ready
            meta = loader.metadata or {}
            test_metrics = meta.get("test_metrics") or meta.get("validation_metrics") or {}
            val_metrics = meta.get("validation_metrics") or {}
            has_metrics = bool(test_metrics.get("roc_auc") is not None)
            batch_ms = meta.get("batch_inference_ms_214k")
            test_rows = meta.get("dataset", {}).get("test_rows_used", 214247 if has_metrics else None)
            metrics_source = "model_metadata"

            # Prefer the fair apples-to-apples 214,247-row benchmark whenever available
            # (fixes CatBoost's original 60,000-row metadata CM/metrics vs 214,247-row XGB/LGB splits
            # and ensures batch latency comes from the same benchmark pass).
            matched_unified = next(
                (row for row in unified_cmp if family.lower() in str(row.get("model", "")).lower()),
                None,
            )
            if ready and matched_unified is not None:
                test_metrics = {
                    "accuracy": matched_unified.get("accuracy"),
                    "precision": matched_unified.get("precision"),
                    "recall": matched_unified.get("recall"),
                    "f1_score": matched_unified.get("f1_score"),
                    "roc_auc": matched_unified.get("roc_auc"),
                    "confusion_matrix": matched_unified.get("confusion_matrix"),
                }
                batch_ms = matched_unified.get("batch_inference_ms_214k", batch_ms)
                cm = test_metrics.get("confusion_matrix") or {}
                cm_total = sum(int(cm.get(k, 0)) for k in ("true_negative", "false_positive", "false_negative", "true_positive"))
                test_rows = cm_total if cm_total > 0 else 214247
                has_metrics = bool(test_metrics.get("roc_auc") is not None)
                metrics_source = "unified_2024_benchmark_214k"
            elif batch_ms is None and key == "catboost":
                xgb_meta = get_xgboost_loader().metadata or {}
                cb_cmp = xgb_meta.get("catboost_comparison_2024") or {}
                if cb_cmp.get("confusion_matrix"):
                    test_metrics = cb_cmp
                    cm = cb_cmp["confusion_matrix"]
                    test_rows = sum(int(cm.get(k, 0)) for k in ("true_negative", "false_positive", "false_negative", "true_positive"))
                    metrics_source = "xgboost_head_to_head_2024_214k"
                batch_ms = cb_cmp.get("batch_inference_ms_214k")

            entries.append(
                {
                    "model_key": key,
                    "id": f"{key}-clf",
                    "family": family,
                    "model_name": meta.get("model_name", f"{family}Classifier"),
                    "version": f"v{meta.get('version', '1.0')}" if ready else "—",
                    "task": "classification",
                    "loaded": ready,
                    "status": "Loaded" if ready else "Not Loaded",
                    "validation_status": "Validation Passed" if (ready and has_metrics) else "Validation Pending",
                    "trained_at": to_utc_iso(meta.get("trained_at")),
                    "trained_at_ist": format_ist_datetime(meta.get("trained_at")),
                    "training_time_seconds": meta.get("training_time_seconds"),
                    "best_iteration": meta.get("best_iteration"),
                    "data_split": meta.get("dataset", {}).get(
                        "split_strategy", "Chronological (2018–2022 / 2023 / 2024)"
                    ),
                    "test_rows": test_rows,
                    "metrics_source": metrics_source,
                    "accuracy": test_metrics.get("accuracy"),
                    "precision": test_metrics.get("precision"),
                    "recall": test_metrics.get("recall"),
                    "f1_score": test_metrics.get("f1_score"),
                    "roc_auc": test_metrics.get("roc_auc"),
                    "confusion_matrix": test_metrics.get("confusion_matrix"),
                    "validation_metrics": val_metrics if val_metrics else None,
                    "batch_inference_ms_214k": batch_ms,
                    "is_calibrated": bool(meta.get("is_calibrated", False)),
                    "calibration_status": "Uncalibrated (Raw Model Probability)",
                    "feature_count": len(meta.get("feature_columns", [])) if meta else 0,
                    "error": None if ready else loader.load_error,
                }
            )
        return entries

    def select_best_model(self, criterion: str = "balanced") -> Dict[str, Any]:
        if criterion not in SUPPORTED_CRITERIA:
            raise AppException(
                f"Invalid criterion '{criterion}'. Supported: {', '.join(SUPPORTED_CRITERIA)}.",
                status_code=400,
                error_code="INVALID_CRITERION",
            )

        all_models = self.list_models_detailed()
        eligible = [
            m
            for m in all_models
            if m["loaded"]
            and m["validation_status"] == "Validation Passed"
            and m["roc_auc"] is not None
            and m["f1_score"] is not None
        ]
        if not eligible:
            raise ServiceNotConfiguredError(
                "No loaded and validated models are available for best-model selection."
            )

        latencies = [m["batch_inference_ms_214k"] for m in eligible if m["batch_inference_ms_214k"]]
        min_lat = min(latencies) if latencies else 1.0
        max_lat = max(latencies) if latencies else 1.0

        scored: List[Dict[str, Any]] = []
        for m in eligible:
            lat = m["batch_inference_ms_214k"]
            if lat and max_lat > min_lat:
                speed_norm = 1.0 - ((lat - min_lat) / (max_lat - min_lat))
            else:
                speed_norm = 1.0 if lat else 0.5

            if criterion == "balanced":
                score = 0.40 * float(m["roc_auc"]) + 0.40 * float(m["f1_score"]) + 0.20 * speed_norm
            elif criterion == "roc_auc":
                score = float(m["roc_auc"])
            elif criterion == "f1_score":
                score = float(m["f1_score"])
            else:  # speed
                score = speed_norm

            scored.append(
                {
                    "model_key": m["model_key"],
                    "model_name": m["model_name"],
                    "version": m["version"],
                    "score": round(score, 4),
                    "roc_auc": m["roc_auc"],
                    "f1_score": m["f1_score"],
                    "accuracy": m["accuracy"],
                    "batch_inference_ms_214k": m["batch_inference_ms_214k"],
                }
            )

        scored.sort(key=lambda x: x["score"], reverse=True)
        winner = scored[0]
        winner_full = next(m for m in eligible if m["model_key"] == winner["model_key"])

        reason_map = {
            "balanced": (
                f"{winner['model_name']} {winner['version']} achieved the highest balanced composite score "
                f"({winner['score']:.4f}), combining ROC-AUC ({winner['roc_auc']:.4f}), F1-score "
                f"({winner['f1_score']:.4f}), and batch inference latency ({winner['batch_inference_ms_214k']} ms)."
            ),
            "roc_auc": (
                f"{winner['model_name']} {winner['version']} achieved the highest held-out 2024 ROC-AUC "
                f"({winner['roc_auc']:.4f})."
            ),
            "f1_score": (
                f"{winner['model_name']} {winner['version']} achieved the highest held-out 2024 F1-score "
                f"({winner['f1_score']:.4f})."
            ),
            "speed": (
                f"{winner['model_name']} {winner['version']} achieved the fastest batch inference time "
                f"on 214,247 held-out rows ({winner['batch_inference_ms_214k']} ms)."
            ),
        }

        return {
            "criterion": criterion,
            "criterion_description": SUPPORTED_CRITERIA[criterion],
            "selected_model": winner_full,
            "ranking": scored,
            "reason": reason_map[criterion],
            "disclaimer": (
                "This model is selected according to the configured evaluation criterion above — "
                "it is NOT claimed to be universally best across every operational scenario."
            ),
        }

    def get_metric_leaders(self, models: List[Dict[str, Any]]) -> Dict[str, Optional[str]]:
        valid = [m for m in models if m["loaded"] and m["accuracy"] is not None]
        if not valid:
            return {}
        leaders: Dict[str, Optional[str]] = {}
        for metric in ("accuracy", "precision", "recall", "f1_score", "roc_auc"):
            candidates = [m for m in valid if m.get(metric) is not None]
            if candidates:
                top = max(candidates, key=lambda x: float(x[metric]))
                leaders[metric] = top["model_name"]
        speed_cands = [m for m in valid if m.get("batch_inference_ms_214k") is not None]
        if speed_cands:
            fastest = min(speed_cands, key=lambda x: float(x["batch_inference_ms_214k"]))
            leaders["batch_inference_ms_214k"] = fastest["model_name"]
        return leaders

    def predict_unified(
        self,
        model_key: str,
        payload: Dict[str, Any],
        criterion: str = "balanced",
    ) -> Dict[str, Any]:
        selected_reason = None
        target_key = model_key.lower()
        if target_key == "best":
            best = self.select_best_model(criterion)
            target_key = best["selected_model"]["model_key"]
            selected_reason = best["reason"]

        spec_map = {k: (fam, loader, cls) for k, fam, loader, cls in _model_registry_specs()}
        if target_key not in spec_map:
            raise AppException(
                f"Unknown model '{model_key}'. Supported: catboost, xgboost, lightgbm, best.",
                status_code=400,
                error_code="INVALID_MODEL_KEY",
            )

        _, _, service_cls = spec_map[target_key]
        t0 = time.perf_counter()
        result = service_cls().predict_classification(payload)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

        result["requested_model"] = model_key
        result["selected_model_key"] = target_key
        result["inference_time_ms"] = elapsed_ms
        if selected_reason:
            result["best_selection_reason"] = selected_reason
            result["selection_criterion"] = criterion
        return result

    def compare_all_models(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if not isinstance(payload, dict) or not payload:
            raise AppException(
                "Prediction payload must be a non-empty JSON object.",
                status_code=400,
                error_code="INVALID_PREDICTION_INPUT",
            )

        results: List[Dict[str, Any]] = []
        classes: List[str] = []

        for key, family, loader, service_cls in _model_registry_specs():
            if not loader.is_ready:
                results.append(
                    {
                        "model_key": key,
                        "model_name": f"{family}Classifier",
                        "version": "—",
                        "available": False,
                        "prediction": None,
                        "probability": None,
                        "probability_pct": None,
                        "inference_time_ms": None,
                        "error": loader.load_error or "Model not loaded",
                    }
                )
                continue

            t0 = time.perf_counter()
            try:
                res = service_cls().predict_classification(payload)
                elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
                pred_cls = res["prediction"]["class"]
                classes.append(pred_cls)
                results.append(
                    {
                        "model_key": key,
                        "model_name": res["model"]["name"],
                        "version": f"v{res['model']['version']}",
                        "available": True,
                        "prediction": pred_cls,
                        "probability": res["prediction"]["probability"],
                        "probability_pct": res["prediction"]["probability_pct"],
                        "inference_time_ms": elapsed_ms,
                        "imputed_feature_count": res["imputed_feature_count"],
                        "is_calibrated_probability": False,
                        "error": None,
                    }
                )
            except Exception as exc:
                results.append(
                    {
                        "model_key": key,
                        "model_name": f"{family}Classifier",
                        "version": "—",
                        "available": False,
                        "prediction": None,
                        "probability": None,
                        "probability_pct": None,
                        "inference_time_ms": None,
                        "error": str(exc),
                    }
                )

        unique_classes = set(classes)
        unanimous = len(unique_classes) == 1 and len(classes) >= 2
        disagreement = len(unique_classes) > 1
        delayed_votes = classes.count("Delayed")
        on_time_votes = classes.count("On Time")

        warning = (
            "Models disagree on the predicted class. Do NOT assume majority voting is automatically correct; "
            "review raw probabilities and feature completeness carefully."
            if disagreement
            else None
        )

        return {
            "status": "success",
            "models_compared": len(results),
            "models_available": len(classes),
            "results": results,
            "agreement": {
                "unanimous": unanimous,
                "disagreement": disagreement,
                "delayed_count": delayed_votes,
                "on_time_count": on_time_votes,
                "summary": (
                    f"All {len(classes)} models agree: {classes[0]}"
                    if unanimous
                    else (
                        f"Disagreement: {delayed_votes} Delayed vs {on_time_votes} On Time"
                        if disagreement
                        else "Insufficient models available for agreement check."
                    )
                ),
                "warning": warning,
            },
            "calibration_note": (
                "All probabilities are raw uncalibrated outputs from each model's independent pipeline. "
                "Do not interpret them as calibrated real-world confidence."
            ),
            "timestamp": to_utc_iso(utc_now()),
            "timestamp_ist": format_ist_datetime(utc_now()),
            "timezone": IST_TIMEZONE_NAME,
        }

    def sync_registry_to_db(self, db: Session) -> None:
        """Persist lightweight metadata & verified metrics into PostgreSQL/SQLite (no binaries)."""
        from app.database.models import ModelRegistryEntry

        try:
            for m in self.list_models_detailed():
                row = db.query(ModelRegistryEntry).filter_by(model_key=m["model_key"]).first()
                if row is None:
                    row = ModelRegistryEntry(
                        model_key=m["model_key"],
                        model_name=m["model_name"],
                        version=m["version"],
                    )
                    db.add(row)
                row.model_name = m["model_name"]
                row.version = m["version"]
                row.task = m["task"]
                row.status = m["status"]
                row.is_calibrated = m["is_calibrated"]
                row.trained_at = m["trained_at"]
                row.metrics_json = {
                    "accuracy": m["accuracy"],
                    "precision": m["precision"],
                    "recall": m["recall"],
                    "f1_score": m["f1_score"],
                    "roc_auc": m["roc_auc"],
                    "batch_inference_ms_214k": m["batch_inference_ms_214k"],
                    "confusion_matrix": m["confusion_matrix"],
                }
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.debug("Skipped model_registry DB sync: %s", exc)
