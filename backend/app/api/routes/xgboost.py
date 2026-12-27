from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.exceptions import ServiceNotConfiguredError
from app.database.connection import get_db
from app.database.models import PredictionRequestLog
from app.ml.xgboost.inference_service import XGBoostInferenceService
from app.ml.xgboost.model_loader import get_xgboost_loader

router = APIRouter(tags=["XGBoost Classification"])


@router.get("/models/xgboost/status", summary="XGBoost classifier readiness status")
async def xgboost_status():
    loader = get_xgboost_loader()
    ready = loader.is_ready
    meta = loader.metadata or {}
    return {
        "status": "loaded" if ready else "not_configured",
        "configured": ready,
        "available": ready,
        "model_name": meta.get("model_name", "XGBoostClassifier") if ready else None,
        "version": meta.get("version") if ready else None,
        "message": (
            f"{meta.get('model_name', 'XGBoostClassifier')} v{meta.get('version', '1.0')} is loaded and ready."
            if ready
            else (loader.load_error or "XGBoost model is not loaded.")
        ),
    }


@router.get("/models/xgboost/metadata", summary="Full XGBoost metadata, schema & real metrics")
async def xgboost_metadata():
    loader = get_xgboost_loader()
    if not loader.is_ready or not loader.metadata:
        raise ServiceNotConfiguredError(
            loader.load_error or "XGBoost metadata unavailable because model is not loaded."
        )
    return loader.metadata


@router.get("/predict/xgboost/health", summary="Check XGBoost prediction service health")
async def xgboost_predict_health():
    loader = get_xgboost_loader()
    ready = loader.is_ready
    meta = loader.metadata or {}
    return {
        "status": "ok" if ready else "not_configured",
        "model_loaded": ready,
        "model_name": meta.get("model_name") if ready else None,
        "model_version": meta.get("version") if ready else None,
        "error": None if ready else loader.load_error,
    }


@router.post(
    "/predict/xgboost/classification",
    summary="Real XGBoostClassifier delay prediction",
)
async def xgboost_predict_classification(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    service = XGBoostInferenceService()
    result = service.predict_classification(payload)

    try:
        entry = PredictionRequestLog(
            endpoint="/api/predict/xgboost/classification",
            train_number=result.get("train_number"),
            request_payload=payload,
            service_status="trained_model",
            message=(
                f"{result['prediction']['class']} "
                f"(raw prob={result['prediction']['probability']:.4f}, "
                f"{result['model']['name']} v{result['model']['version']})"
            ),
        )
        db.add(entry)
        db.commit()
    except Exception:
        db.rollback()

    return result
