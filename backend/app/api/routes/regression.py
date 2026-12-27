from __future__ import annotations

from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.ml.regression.service import RegressionService

router = APIRouter(prefix="/regression", tags=["Delay Duration Regression"])


class RegressionPredictPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    model: Literal["catboost", "xgboost", "lightgbm", "best"] = Field(
        default="best",
        description="Regression model key to run.",
    )
    criterion: Literal["balanced", "rmse", "mae", "r2", "speed"] = Field(
        default="balanced",
        description="Selection criterion used when model='best'.",
    )
    features: Optional[Dict[str, Any]] = None
    departure_date: Optional[str] = None
    train_number: Optional[str] = None
    departure_hour: Optional[Any] = None
    distance_km: Optional[Any] = None
    scheduled_stops: Optional[Any] = None
    zone: Optional[str] = None
    day_of_week: Optional[Any] = None
    month: Optional[Any] = None
    season: Optional[str] = None
    incoming_rake_status: Optional[str] = None
    incoming_rake_delay_min: Optional[Any] = None

    def to_inference_dict(self) -> Dict[str, Any]:
        if isinstance(self.features, dict):
            return {"features": self.features}
        data = self.model_dump(exclude={"model", "criterion", "features"}, exclude_none=True)
        return data


@router.get("/models", summary="List all regression models with verified held-out metrics")
async def regression_models(db: Session = Depends(get_db)):
    svc = RegressionService()
    svc.sync_registry_to_db(db)
    models = svc.list_models_detailed()
    return {
        "total": len(models),
        "loaded_count": sum(1 for m in models if m["loaded"]),
        "task": "regression",
        "unit": "minutes",
        "models": models,
    }


@router.get("/models/status", summary="Loading & validation status for each regressor")
async def regression_models_status():
    models = RegressionService().list_models_detailed()
    return {
        "task": "regression",
        "loaded_count": sum(1 for m in models if m["loaded"]),
        "total_models": len(models),
        "models": {
            m["model_key"]: {
                "model_name": m["model_name"],
                "version": m["version"],
                "loaded": m["loaded"],
                "status": m["status"],
                "validation_status": m["validation_status"],
                "trained_at": m["trained_at"],
                "trained_at_ist": m["trained_at_ist"],
                "error": m["error"],
            }
            for m in models
        },
    }


@router.get("/models/comparison", summary="Head-to-head MAE, RMSE, R², scatter & residual comparison")
async def regression_models_comparison():
    return RegressionService().comparison_payload()


@router.get("/health", summary="Regression inference subsystem health matrix")
async def regression_health():
    models = RegressionService().list_models_detailed()
    all_ok = all(m["loaded"] for m in models)
    any_ok = any(m["loaded"] for m in models)
    return {
        "status": "ok" if all_ok else ("degraded" if any_ok else "unavailable"),
        "task": "regression",
        "loaded_count": sum(1 for m in models if m["loaded"]),
        "total_models": len(models),
        "models": {
            m["model_key"]: {"loaded": m["loaded"], "version": m["version"], "error": m["error"]}
            for m in models
        },
    }


@router.get("/predictions", summary="Recent persisted regression predictions (separate from observed delays)")
async def list_regression_predictions(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    from app.core.timezone_utils import IST_TIMEZONE_NAME, format_ist_datetime, to_utc_iso
    from app.database.models import RegressionPredictionLog

    try:
        rows = (
            db.query(RegressionPredictionLog)
            .order_by(RegressionPredictionLog.created_at.desc())
            .limit(limit)
            .all()
        )
        return [
            {
                "id": r.id,
                "model_key": r.model_key,
                "model_name": r.model_name,
                "model_version": r.model_version,
                "train_number": r.train_number,
                "predicted_delay_minutes": r.predicted_delay_minutes,
                "observed_delay_minutes": r.observed_delay_minutes,
                "prediction_type": r.prediction_type,
                "created_at": to_utc_iso(r.created_at),
                "created_at_ist": format_ist_datetime(r.created_at),
                "timezone": IST_TIMEZONE_NAME,
            }
            for r in rows
        ]
    except Exception:
        return []


@router.post("/catboost/predict", summary="Predict delay duration (min) with CatBoostRegressor")
async def predict_catboost_reg(payload: Dict[str, Any], db: Session = Depends(get_db)):
    return RegressionService().predict("catboost", payload, db=db)


@router.post("/xgboost/predict", summary="Predict delay duration (min) with XGBoostRegressor")
async def predict_xgboost_reg(payload: Dict[str, Any], db: Session = Depends(get_db)):
    return RegressionService().predict("xgboost", payload, db=db)


@router.post("/lightgbm/predict", summary="Predict delay duration (min) with LightGBMRegressor")
async def predict_lightgbm_reg(payload: Dict[str, Any], db: Session = Depends(get_db)):
    return RegressionService().predict("lightgbm", payload, db=db)


@router.post("/predict", summary="Unified regression endpoint (catboost | xgboost | lightgbm | best)")
async def predict_unified_reg(req: RegressionPredictPayload, db: Session = Depends(get_db)):
    return RegressionService().predict(
        req.model,
        req.to_inference_dict(),
        criterion=req.criterion,
        db=db,
    )
