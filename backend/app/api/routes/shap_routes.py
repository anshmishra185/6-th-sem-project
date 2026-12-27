from __future__ import annotations

import io
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Query
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from app.core.exceptions import AppException, NotFoundError
from app.core.logging import logger
from app.services.shap_classification_service import ShapClassificationService
from app.services.shap_pdf_service import ShapPdfService
from app.services.shap_regression_service import ShapRegressionService
from app.services.shap_service import ShapCoreService

router = APIRouter(prefix="/xai", tags=["SHAP Explainable AI"])

VALID_PLOTS = {"importance_bar", "summary", "beeswarm", "dependence", "waterfall_sample"}


class LocalExplainRequest(BaseModel):
    model_config = ConfigDict(extra="allow")

    model: Literal["catboost", "xgboost", "lightgbm"] = Field(default="catboost")
    top_k: int = Field(default=12, ge=3, le=40)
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

    def to_payload(self) -> Dict[str, Any]:
        if isinstance(self.features, dict):
            return {"features": self.features}
        return self.model_dump(exclude={"model", "top_k", "features"}, exclude_none=True)


@router.get("/health", summary="SHAP explainability subsystem health")
async def xai_health():
    st = ShapCoreService().list_models_status()
    return {
        "status": "ok" if st["ready_count"] == st["total_models"] else ("degraded" if st["ready_count"] > 0 else "unavailable"),
        "ready_count": st["ready_count"],
        "total_models": st["total_models"],
    }


@router.get("/models", summary="All 6 models & SHAP cache status")
async def xai_models():
    return ShapCoreService().list_models_status()


@router.get("/models/status", summary="Detailed SHAP readiness status across all 6 models")
async def xai_models_status():
    return ShapCoreService().list_models_status()


@router.get("/classification/comparison", summary="Compare mean |SHAP| feature importance across 3 classifiers")
async def xai_clf_comparison(top_n: int = Query(12, ge=3, le=40)):
    return ShapClassificationService().compare_models(top_n=top_n)


@router.get("/regression/comparison", summary="Compare mean |SHAP| feature importance across 3 regressors")
async def xai_reg_comparison(top_n: int = Query(12, ge=3, le=40)):
    return ShapRegressionService().compare_models(top_n=top_n)


@router.get("/classification/{model_name}/global", summary="Global SHAP explanation for a classification model")
async def xai_clf_global(model_name: str):
    return ShapClassificationService().get_global(model_name)


@router.get("/regression/{model_name}/global", summary="Global SHAP explanation for a regression model")
async def xai_reg_global(model_name: str):
    return ShapRegressionService().get_global(model_name)


@router.get("/classification/{model_name}/feature-importance", summary="SHAP mean |value| ranking for a classifier")
async def xai_clf_fi(model_name: str):
    return ShapClassificationService().get_feature_importance(model_name)


@router.get("/regression/{model_name}/feature-importance", summary="SHAP mean |value| ranking for a regressor")
async def xai_reg_fi(model_name: str):
    return ShapRegressionService().get_feature_importance(model_name)


@router.get("/classification/{model_name}/plots", summary="List available global SHAP plot URLs for a classifier")
async def xai_clf_plots(model_name: str):
    svc = ShapClassificationService()
    data = svc.get_global(model_name)
    return {
        "task": "classification",
        "model_key": model_name,
        "plots": {
            p: f"/api/xai/classification/{model_name}/plots/{p}"
            for p in data.get("plots_available", [])
        },
    }


@router.get("/regression/{model_name}/plots", summary="List available global SHAP plot URLs for a regressor")
async def xai_reg_plots(model_name: str):
    svc = ShapRegressionService()
    data = svc.get_global(model_name)
    return {
        "task": "regression",
        "model_key": model_name,
        "plots": {
            p: f"/api/xai/regression/{model_name}/plots/{p}"
            for p in data.get("plots_available", [])
        },
    }


@router.get("/classification/{model_name}/plots/{plot_name}", summary="Serve real SHAP plot PNG for a classifier")
async def xai_clf_plot_image(model_name: str, plot_name: str):
    if plot_name not in VALID_PLOTS:
        raise NotFoundError(f"Unknown plot '{plot_name}'.")
    path = ShapClassificationService().get_plot_path(model_name, plot_name)
    if path is None:
        raise NotFoundError("Plot image not generated yet.")
    return FileResponse(str(path), media_type="image/png")


@router.get("/regression/{model_name}/plots/{plot_name}", summary="Serve real SHAP plot PNG for a regressor")
async def xai_reg_plot_image(model_name: str, plot_name: str):
    if plot_name not in VALID_PLOTS:
        raise NotFoundError(f"Unknown plot '{plot_name}'.")
    path = ShapRegressionService().get_plot_path(model_name, plot_name)
    if path is None:
        raise NotFoundError("Plot image not generated yet.")
    return FileResponse(str(path), media_type="image/png")


@router.post("/classification/explain", summary="Local SHAP explanation + waterfall plot for a classifier")
async def xai_clf_explain(req: LocalExplainRequest):
    return ShapClassificationService().explain_prediction(req.model, req.to_payload(), top_k=req.top_k)


@router.post("/regression/explain", summary="Local SHAP explanation + waterfall plot for a regressor")
async def xai_reg_explain(req: LocalExplainRequest):
    return ShapRegressionService().explain_prediction(req.model, req.to_payload(), top_k=req.top_k)


def _stream_xai_pdf() -> StreamingResponse:
    try:
        pdf_bytes = ShapPdfService().generate_pdf_bytes()
    except Exception as exc:
        logger.exception("Failed generating SHAP PDF report: %s", exc)
        raise AppException("Unable to generate SHAP explainability PDF report.", status_code=500, error_code="XAI_PDF_FAILED") from exc
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="RailAI_SHAP_Explainability_Report.pdf"',
            "Content-Length": str(len(pdf_bytes)),
            "Cache-Control": "no-store",
        },
    )


@router.post("/report/generate", summary="Generate & download RailAI_SHAP_Explainability_Report.pdf")
async def xai_report_post():
    return _stream_xai_pdf()


@router.get("/report/generate", summary="Generate & download RailAI_SHAP_Explainability_Report.pdf (GET)")
async def xai_report_get():
    return _stream_xai_pdf()
