from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter

from app.core.exceptions import ServiceNotConfiguredError
from app.ml.model_loader import get_model_loader
from app.ml.xgboost.model_loader import get_xgboost_loader
from app.ml.lightgbm.model_loader import get_lightgbm_loader
from app.schemas.common import PlaceholderServiceResponse

router = APIRouter(tags=["Models & Metadata"])

OTHER_ML_MSG = (
    "Active classification models: CatBoostClassifier, XGBoostClassifier, and LightGBMClassifier (when loaded). "
    "Regression, SHAP explainability, and calibration remain pending future phases."
)


def _registry_entries() -> List[Dict[str, Any]]:
    """Reusable model registry metadata supporting CatBoost, XGBoost & LightGBM."""
    entries: List[Dict[str, Any]] = []
    for loader, entry_id, family in (
        (get_model_loader(), "catboost-clf", "CatBoost"),
        (get_xgboost_loader(), "xgboost-clf", "XGBoost"),
        (get_lightgbm_loader(), "lightgbm-clf", "LightGBM"),
    ):
        if loader.is_ready and loader.metadata:
            m = loader.metadata
            val = m.get("test_metrics") or m.get("validation_metrics") or {}
            entries.append(
                {
                    "id": entry_id,
                    "model_name": m.get("model_name", f"{family}Classifier"),
                    "family": family,
                    "task": "classification",
                    "version": f"v{m.get('version', '1.0')}",
                    "status": "Active",
                    "trained_at": m.get("trained_at"),
                    "data_split": m.get("dataset", {}).get("split_strategy", "Chronological"),
                    "evaluation_method": "Held-out 2024 Test / 2023 Validation",
                    "accuracy": val.get("accuracy"),
                    "precision": val.get("precision"),
                    "recall": val.get("recall"),
                    "f1_score": val.get("f1_score"),
                    "roc_auc": val.get("roc_auc"),
                    "mae": None,
                    "rmse": None,
                    "r2_score": None,
                }
            )
    return entries


@router.get("/models", summary="Active trained models list")
async def list_models():
    models = _registry_entries()
    ready = len(models) > 0
    return {
        "configured": ready,
        "available": ready,
        "models": models,
        "message": OTHER_ML_MSG,
    }


@router.get("/models/status", summary="Model availability & readiness status")
async def models_status():
    cb_ready = get_model_loader().is_ready
    xgb_ready = get_xgboost_loader().is_ready
    lgb_ready = get_lightgbm_loader().is_ready
    any_ready = cb_ready or xgb_ready or lgb_ready
    return {
        "status": "loaded" if any_ready else "not_configured",
        "configured": any_ready,
        "available": any_ready,
        "message": OTHER_ML_MSG,
        "endpoint": "/api/models/status",
        "details": {
            "classification": "loaded" if cb_ready else "not_configured",
            "catboost": "loaded" if cb_ready else "not_configured",
            "xgboost": "loaded" if xgb_ready else "not_configured",
            "lightgbm": "loaded" if lgb_ready else "not_configured",
            "regression": "not_configured",
            "propagation": "not_configured",
            "explainability": "not_configured",
            "reliability": "not_configured",
        },
    }


@router.get("/models/metadata", summary="Full trained CatBoost model metadata & feature schema")
async def models_metadata():
    loader = get_model_loader()
    if not loader.is_ready or not loader.metadata:
        raise ServiceNotConfiguredError(
            loader.load_error or "CatBoost metadata unavailable because model is not loaded."
        )
    return loader.metadata


@router.get("/models/versions", summary="Trained model versions")
async def models_versions():
    models = _registry_entries()
    return {
        "configured": len(models) > 0,
        "available": len(models) > 0,
        "versions": [
            {
                "model_name": m["model_name"],
                "version": m["version"],
                "trained_at": m["trained_at"],
            }
            for m in models
        ],
    }


@router.get("/models/metrics", summary="Real classification metrics (regression remains blank)")
async def models_metrics():
    cb_loader = get_model_loader()
    models = _registry_entries()
    if not cb_loader.is_ready or not cb_loader.metadata:
        return {
            "available": len(models) > 0,
            "configured": len(models) > 0,
            "classification": {
                "model_name": models[0]["model_name"] if models else "Not Configured",
                "version": models[0]["version"] if models else "—",
                "last_trained": models[0]["trained_at"] if models else None,
                "dataset_rows": None,
                "accuracy": models[0]["accuracy"] if models else None,
                "precision": models[0]["precision"] if models else None,
                "recall": models[0]["recall"] if models else None,
                "f1_score": models[0]["f1_score"] if models else None,
                "roc_auc": models[0]["roc_auc"] if models else None,
                "confusion_matrix": None,
            },
            "regression": {
                "model_name": "Not Configured (Phase Pending)",
                "version": "—",
                "last_trained": None,
                "dataset_rows": None,
                "mae": None,
                "rmse": None,
                "r2_score": None,
            },
            "comparison": [
                {
                    "model": m["model_name"],
                    "rocAuc": m["roc_auc"],
                    "f1": m["f1_score"],
                    "accuracy": m["accuracy"],
                }
                for m in models
            ],
            "feature_importance": [],
            "training_notes": OTHER_ML_MSG,
        }

    m = cb_loader.metadata
    val = m.get("test_metrics") or m.get("validation_metrics") or {}
    return {
        "available": True,
        "configured": True,
        "classification": {
            "model_name": m.get("model_name", "CatBoostClassifier"),
            "version": f"v{m.get('version', '1.0')}",
            "last_trained": m.get("trained_at"),
            "dataset_rows": m.get("dataset", {}).get("train_rows_used"),
            "accuracy": val.get("accuracy"),
            "precision": val.get("precision"),
            "recall": val.get("recall"),
            "f1_score": val.get("f1_score"),
            "roc_auc": val.get("roc_auc"),
            "confusion_matrix": val.get("confusion_matrix"),
        },
        "regression": {
            "model_name": "Not Configured (Phase Pending)",
            "version": "—",
            "last_trained": None,
            "dataset_rows": None,
            "mae": None,
            "rmse": None,
            "r2_score": None,
        },
        "comparison": [
            {
                "model": item["model_name"],
                "rocAuc": item["roc_auc"],
                "f1": item["f1_score"],
                "accuracy": item["accuracy"],
            }
            for item in models
        ],
        "feature_importance": m.get("feature_importance_gain", []),
        "training_notes": OTHER_ML_MSG,
    }


@router.get("/models/comparison", summary="Multi-model comparison (CatBoost vs XGBoost vs LightGBM)")
async def models_comparison():
    from app.ml.multi_model_service import MultiModelService

    svc = MultiModelService()
    models = svc.list_models_detailed()
    loaded = [m for m in models if m["loaded"] and m["roc_auc"] is not None]
    if not loaded:
        return {
            "available": False,
            "best_classification_model": None,
            "best_regression_model": None,
            "selection_criterion": "Pending ML integration",
            "models": [],
            "metric_leaders": {},
            "roc_curves": [],
            "evaluation_note": OTHER_ML_MSG,
        }

    best = svc.select_best_model("balanced")
    leaders = svc.get_metric_leaders(models)
    return {
        "available": True,
        "best_classification_model": f"{best['selected_model']['model_name']} {best['selected_model']['version']}",
        "best_regression_model": None,
        "selection_criterion": best["criterion_description"],
        "best_selection_reason": best["reason"],
        "metric_leaders": leaders,
        "models": models,
        "roc_curves": [],
        "evaluation_note": OTHER_ML_MSG,
    }


@router.get("/explainability/status", summary="Explainability (SHAP) service availability placeholder")
async def explainability_status():
    return PlaceholderServiceResponse(
        endpoint="/api/explainability/status",
        message="Explainability service is not configured. SHAP integration will be added separately.",
    )


@router.get("/reliability/status", summary="Reliability / Conformal Prediction service placeholder")
async def reliability_status():
    return PlaceholderServiceResponse(
        endpoint="/api/reliability/status",
        message="Reliability service is not configured. Calibration & conformal intervals will be added separately.",
    )
