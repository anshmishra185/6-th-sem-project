from fastapi import APIRouter

from app.api.routes import (
    analytics,
    dataset,
    lightgbm,
    live_railway,
    model_status,
    multi_model,
    predictions,
    propagation,
    regression,
    regression_report,
    reliability_routes,
    shap_routes,
    stations,
    system,
    trains,
    xgboost,
)

api_router = APIRouter()
api_router.include_router(system.router)
api_router.include_router(dataset.router)
api_router.include_router(trains.router)
api_router.include_router(stations.router)
api_router.include_router(analytics.router)
api_router.include_router(predictions.router)
api_router.include_router(xgboost.router)
api_router.include_router(lightgbm.router)
api_router.include_router(multi_model.router)
api_router.include_router(regression.router)
api_router.include_router(regression_report.router)
api_router.include_router(shap_routes.router)
api_router.include_router(reliability_routes.router)
api_router.include_router(live_railway.router)
api_router.include_router(propagation.router)
api_router.include_router(model_status.router)
