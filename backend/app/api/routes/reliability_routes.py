from __future__ import annotations

import io
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from app.core.exceptions import AppException, NotFoundError
from app.core.logging import logger
from app.services.calibration_service import PLOTS_DIR, CalibrationService
from app.services.conformal_prediction_service import ConformalPredictionService
from app.services.reliability_pdf_service import ReliabilityPdfService
from app.services.reliability_service import ReliabilityService

router = APIRouter(prefix="/reliability", tags=["Prediction Reliability & Uncertainty"])

ALLOWED_PLOTS = {
    "clf_catboost_reliability.png",
    "clf_xgboost_reliability.png",
    "clf_lightgbm_reliability.png",
    "clf_catboost_prob_dist.png",
    "clf_xgboost_prob_dist.png",
    "clf_lightgbm_prob_dist.png",
    "clf_brier_ece_comparison.png",
    "reg_catboost_intervals90.png",
    "reg_xgboost_intervals90.png",
    "reg_lightgbm_intervals90.png",
    "reg_coverage_width_comparison.png",
}


class CalibratedPredictRequest(BaseModel):
    model_config = ConfigDict(extra="allow")
    model: Literal["catboost", "xgboost", "lightgbm"] = "catboost"
    features: Optional[Dict[str, Any]] = None
    departure_date: Optional[str] = None
    train_number: Optional[str] = None
    departure_hour: Optional[Any] = None
    zone: Optional[str] = None
    month: Optional[Any] = None
    season: Optional[str] = None
    incoming_rake_status: Optional[str] = None

    def to_payload(self) -> Dict[str, Any]:
        if isinstance(self.features, dict):
            return {"features": self.features}
        return self.model_dump(exclude={"model", "features"}, exclude_none=True)


class IntervalPredictRequest(CalibratedPredictRequest):
    coverage_level: float = Field(default=0.90)

    def to_payload(self) -> Dict[str, Any]:
        if isinstance(self.features, dict):
            return {"features": self.features}
        return self.model_dump(exclude={"model", "coverage_level", "features"}, exclude_none=True)


@router.get("/health", summary="Prediction reliability & uncertainty health")
async def rel_health():
    return ReliabilityService().models_status()


@router.get("/models", summary="Reliability status across all 6 models")
async def rel_models():
    return ReliabilityService().models_status()


@router.get("/models/status", summary="Calibration & conformal readiness status")
async def rel_models_status():
    return ReliabilityService().models_status()


@router.get("/summary", summary="Unified reliability summary (classification + regression)")
async def rel_summary():
    return ReliabilityService().summary()


@router.get("/classification/comparison", summary="Raw vs calibrated Brier, LogLoss & ECE comparison")
async def rel_clf_comparison():
    return CalibrationService().get_classification_comparison()


@router.get("/classification/{model_name}/calibration", summary="Calibration details for a single classifier")
async def rel_clf_single(model_name: str):
    if model_name.lower() not in ("catboost", "xgboost", "lightgbm"):
        raise AppException(f"Unknown classification model '{model_name}'.", status_code=400, error_code="INVALID_MODEL_KEY")
    info = CalibrationService().get_model_calibration_info(model_name)
    if not info:
        raise NotFoundError(f"Calibration data unavailable for '{model_name}'.")
    return info


@router.post("/classification/predict", summary="Generate raw & calibrated classification probability")
async def rel_clf_predict(req: CalibratedPredictRequest):
    return ReliabilityService().predict_classification_calibrated(req.model, req.to_payload())


@router.get("/regression/comparison", summary="Conformal prediction coverage & interval width comparison")
async def rel_reg_comparison():
    return ConformalPredictionService().get_regression_comparison()


@router.get("/regression/{model_name}/interval-status", summary="Interval quantiles & coverage status for a regressor")
async def rel_reg_single(model_name: str):
    if model_name.lower() not in ("catboost", "xgboost", "lightgbm"):
        raise AppException(f"Unknown regression model '{model_name}'.", status_code=400, error_code="INVALID_MODEL_KEY")
    info = ConformalPredictionService().get_model_uncertainty_info(model_name)
    if not info:
        raise NotFoundError(f"Uncertainty metadata unavailable for '{model_name}'.")
    return info


@router.post("/regression/predict", summary="Generate delay prediction with split conformal interval")
async def rel_reg_predict(req: IntervalPredictRequest):
    return ReliabilityService().predict_regression_interval(
        req.model, req.to_payload(), coverage_level=req.coverage_level
    )


@router.get("/plots/{filename}", summary="Serve verified reliability/conformal PNG chart")
async def rel_plot(filename: str):
    if filename not in ALLOWED_PLOTS:
        raise NotFoundError("Unknown reliability plot.")
    path = PLOTS_DIR / filename
    if not path.is_file():
        raise NotFoundError("Reliability plot not generated yet.")
    return FileResponse(str(path), media_type="image/png")


def _stream_rel_pdf() -> StreamingResponse:
    try:
        pdf_bytes = ReliabilityPdfService().generate_pdf_bytes()
    except Exception as exc:
        logger.exception("Failed generating reliability PDF: %s", exc)
        raise AppException("Unable to generate prediction reliability PDF report.", status_code=500, error_code="RELIABILITY_PDF_FAILED") from exc
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="RailAI_Prediction_Reliability_Report.pdf"',
            "Content-Length": str(len(pdf_bytes)),
            "Cache-Control": "no-store",
        },
    )


@router.post("/report/generate", summary="Generate & download RailAI_Prediction_Reliability_Report.pdf")
async def rel_pdf_post():
    return _stream_rel_pdf()


@router.get("/report/generate", summary="Generate & download RailAI_Prediction_Reliability_Report.pdf (GET)")
async def rel_pdf_get():
    return _stream_rel_pdf()
