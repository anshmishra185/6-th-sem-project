from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.exceptions import ServiceNotConfiguredError
from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso
from app.database.connection import get_db
from app.ml.inference_service import CatBoostInferenceService
from app.ml.model_loader import get_model_loader
from app.schemas.common import PlaceholderServiceResponse
from app.services.database_service import DatabaseService

router = APIRouter(tags=["Predictions"])

NOT_CONFIGURED_MESSAGE = (
    "This prediction service is not configured yet. Only CatBoostClassifier classification is active in this phase."
)


def _placeholder_response(
    endpoint: str, payload: Dict[str, Any], db: Session, message: str = NOT_CONFIGURED_MESSAGE
) -> JSONResponse:
    logged = DatabaseService.log_prediction_placeholder_request(
        db=db,
        endpoint=endpoint,
        payload=payload,
        message=message,
    )
    body = PlaceholderServiceResponse(
        status="not_configured",
        configured=False,
        available=False,
        message=message,
        endpoint=endpoint,
        request_logged=logged,
        details={
            "note": "Regression, complete two-stage, and propagation models are not implemented in this CatBoost classification phase."
        },
    ).model_dump()
    return JSONResponse(status_code=503, content=body)


@router.get("/predict/health", summary="Check CatBoost prediction service readiness")
async def predict_health():
    loader = get_model_loader()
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
    "/predict/classification",
    summary="Real CatBoostClassifier delay prediction",
)
async def predict_classification(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    service = CatBoostInferenceService()
    result = service.predict_classification(payload)

    # Persist real inference record safely (never breaks prediction on transient DB hiccup)
    try:
        from app.database.models import PredictionRequestLog

        entry = PredictionRequestLog(
            endpoint="/api/predict/classification",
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


@router.post(
    "/predict/duration",
    summary="Estimate delay duration (minutes) using trained regression models",
)
async def predict_duration_endpoint(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    from app.ml.regression.service import RegressionService

    model_key = str(payload.get("model", "best")).lower()
    clean_payload = {k: v for k, v in payload.items() if k != "model"}
    return RegressionService().predict(model_key, clean_payload, db=db)


@router.post(
    "/predict/complete",
    summary="Two-stage prediction interface placeholder (regression not implemented yet)",
)
async def predict_complete_placeholder(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    return _placeholder_response("/api/predict/complete", payload, db)


@router.post(
    "/predict/propagation-risk",
    summary="Propagation risk interface placeholder (not implemented in this phase)",
)
async def predict_propagation_placeholder(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
):
    return _placeholder_response("/api/predict/propagation-risk", payload, db)


@router.get("/predictions", summary="Persisted prediction & request logs from database")
async def list_prediction_logs(db: Session = Depends(get_db)):
    from app.database.models import PredictionRequestLog

    try:
        rows = (
            db.query(PredictionRequestLog)
            .order_by(PredictionRequestLog.created_at.desc())
            .limit(100)
            .all()
        )
        return [
            {
                "id": r.id,
                "endpoint": r.endpoint,
                "train_number": r.train_number,
                "service_status": r.service_status,
                "message": r.message,
                "created_at": to_utc_iso(r.created_at),
                "created_at_ist": format_ist_datetime(r.created_at),
                "timezone": IST_TIMEZONE_NAME,
            }
            for r in rows
        ]
    except Exception:
        return []
