from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.exceptions import ServiceNotConfiguredError
from app.database.connection import get_db
from app.database.models import PredictionRequestLog
from app.ml.lightgbm.inference_service import LightGBMInferenceService
from app.ml.lightgbm.model_loader import get_lightgbm_loader

router = APIRouter(tags=["LightGBM Classification"])


@router.get("/models/lightgbm/status", summary="LightGBM classifier readiness status")
async def lightgbm_status():
    loader = get_lightgbm_loader()
    ready = loader.is_ready
    meta = loader.metadata or {}
    return {
        "status": "loaded" if ready else "not_configured",
        "configured": ready,
        "available": ready,
        "model_name": meta.get("model_name", "LightGBMClassifier") if ready else None,
        "version": meta.get("version") if ready else None,
        "message": (
            f"{meta.get('model_name', 'LightGBMClassifier')} v{meta.get('version', '1.0')} is loaded and ready."
            if ready
            else (loader.load_error or "LightGBM model is not loaded.")
        ),
    }


@router.get("/models/lightgbm/metadata", summary="Full LightGBM metadata, schema & real metrics")
async def lightgbm_metadata():
    loader = get_lightgbm_loader()
    if not loader.is_ready or not loader.metadata:
        raise ServiceNotConfiguredError(
            loader.load_error or "LightGBM metadata unavailable because model is not loaded."
        )
    return loader.metadata


@router.get("/predict/lightgbm/health", summary="Check LightGBM prediction service health")
async def lightgbm_predict_health():
    loader = get_lightgbm_loader()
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
    "/predict/lightgbm/classification",
    summary="Real LightGBMClassifier delay prediction",
)
async def lightgbm_predict_classification(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    service = LightGBMInferenceService()
    result = service.predict_classification(payload)

    try:
        entry = PredictionRequestLog(
            endpoint="/api/predict/lightgbm/classification",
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
