from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.models import PredictionRequestLog
from app.ml.multi_model_service import MultiModelService, SUPPORTED_CRITERIA
from app.schemas.multi_model import MultiModelPredictRequest

router = APIRouter(tags=["Multi-Model Intelligence Centre"])


@router.get("/models/available", summary="List all models with live status & verified held-out metrics")
async def models_available(db: Session = Depends(get_db)):
    svc = MultiModelService()
    svc.sync_registry_to_db(db)
    models = svc.list_models_detailed()
    return {
        "total": len(models),
        "loaded_count": sum(1 for m in models if m["loaded"]),
        "models": models,
        "supported_criteria": SUPPORTED_CRITERIA,
    }


@router.get("/models/best", summary="Select best validated model using a configurable criterion")
async def models_best(
    criterion: str = Query("balanced", description="balanced | roc_auc | f1_score | speed"),
):
    return MultiModelService().select_best_model(criterion)


@router.get("/models/health", summary="Health matrix across all three classification models")
async def models_health():
    models = MultiModelService().list_models_detailed()
    all_ok = all(m["loaded"] for m in models)
    return {
        "status": "ok" if all_ok else ("degraded" if any(m["loaded"] for m in models) else "unavailable"),
        "loaded_count": sum(1 for m in models if m["loaded"]),
        "total_models": len(models),
        "models": {m["model_key"]: {"loaded": m["loaded"], "version": m["version"], "error": m["error"]} for m in models},
    }


@router.post("/predict/multi-model", summary="Unified prediction endpoint supporting catboost | xgboost | lightgbm | best")
async def predict_multi_model(
    req: MultiModelPredictRequest,
    db: Session = Depends(get_db),
):
    svc = MultiModelService()
    payload = req.to_inference_payload()
    result = svc.predict_unified(req.model, payload, criterion=req.criterion)

    try:
        db.add(
            PredictionRequestLog(
                endpoint=f"/api/predict/multi-model ({result['selected_model_key']})",
                train_number=result.get("train_number"),
                request_payload=payload,
                service_status="trained_model",
                message=(
                    f"{result['prediction']['class']} "
                    f"(raw prob={result['prediction']['probability']:.4f}, "
                    f"{result['model']['name']} v{result['model']['version']}, "
                    f"{result['inference_time_ms']}ms)"
                ),
            )
        )
        db.commit()
    except Exception:
        db.rollback()

    return result


@router.post("/predict/compare-all", summary="Run identical railway input through CatBoost, XGBoost & LightGBM")
async def predict_compare_all(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    svc = MultiModelService()
    body = payload["features"] if isinstance(payload.get("features"), dict) else payload
    result = svc.compare_all_models({"features": body} if isinstance(payload.get("features"), dict) else payload)

    try:
        db.add(
            PredictionRequestLog(
                endpoint="/api/predict/compare-all",
                train_number=str(body.get("train_number")) if body.get("train_number") else None,
                request_payload=body,
                service_status="trained_model",
                message=result["agreement"]["summary"],
            )
        )
        db.commit()
    except Exception:
        db.rollback()

    return result
