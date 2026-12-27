from __future__ import annotations

import io
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.logging import logger
from app.database.connection import get_db
from app.services.live_railway.schemas import LivePredictionRequest
from app.services.live_railway.service import LiveRailwayService
from app.services.live_railway.validators import validate_station_code
from app.services.live_railway_pdf_service import LiveRailwayPdfService

router = APIRouter(prefix="/live", tags=["Live Railway Data & Weather"])


@router.get("/health", summary="Live railway & weather integration health")
def live_health(
    verify: bool = Query(default=False, description="When true, actively probes configured railway provider"),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().health(db, verify=verify)


@router.get("/providers", summary="List audited railway and weather providers")
def live_providers(db: Session = Depends(get_db)):
    return LiveRailwayService().get_providers_status(db)


@router.get("/providers/status", summary="Detailed connection status of all live providers")
def live_providers_status(
    verify: bool = Query(default=False, description="When true, performs live auth/health probe on configured provider"),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().get_providers_status(db, verify=verify)


@router.post("/providers/verify", summary="Actively test configured railway provider credentials & connectivity")
def live_providers_verify(db: Session = Depends(get_db)):
    return LiveRailwayService().verify_provider_connection(db)


@router.get("/trains/search", summary="Search live trains (requires authorised provider credentials)")
def live_train_search(
    q: str = Query(..., min_length=1, description="Train number or name"),
    date: Optional[str] = Query(default=None, description="Optional journey date DD-MM-YYYY or YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().search_trains(db, query=q, journey_date=date)


@router.get("/trains/{train_number}", summary="Get live train summary and current status")
def live_train_detail(
    train_number: str,
    date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().get_train_status(db, train_number=train_number, journey_date=date)


@router.get("/trains/{train_number}/status", summary="Get live train running status")
def live_train_status(
    train_number: str,
    date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().get_train_status(db, train_number=train_number, journey_date=date)


@router.post("/trains/{train_number}/refresh", summary="Force refresh live running status for a train")
def live_train_refresh(
    train_number: str,
    date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return LiveRailwayService().get_train_status(
        db, train_number=train_number, journey_date=date, force_refresh=True
    )


@router.get("/trains/{train_number}/schedule", summary="Get normalised schedule for a train")
def live_train_schedule(
    train_number: str,
    db: Session = Depends(get_db),
):
    return LiveRailwayService().get_schedule(db, train_number=train_number)


@router.get("/stations/search", summary="Search verified major Indian railway stations")
def live_station_search(q: str = Query(default="")):
    return LiveRailwayService().search_stations(query=q)


@router.get("/stations/{station_code}", summary="Get station board (if connected) and real live weather")
def live_station_info(station_code: str, db: Session = Depends(get_db)):
    return LiveRailwayService().get_station_info(db, station_code=station_code)


@router.get("/weather", summary="Get real live weather at a verified Indian railway station")
def live_weather(
    station: str = Query(default="NDLS", description="Station code, e.g. NDLS, CSMT, HWH, MAS"),
    refresh: bool = Query(default=False, description="Force refresh bypassing cache TTL"),
    db: Session = Depends(get_db),
):
    code = validate_station_code(station)
    return LiveRailwayService().weather.get_station_weather(db, station_code=code, force_refresh=refresh).model_dump()


@router.get("/data/freshness", summary="Cache freshness and storage status across live tables")
def live_freshness(db: Session = Depends(get_db)):
    return LiveRailwayService().get_freshness_summary(db)


@router.post("/predict/compatibility", summary="Check 40-feature ML compatibility without fabricating inputs")
def live_predict_compatibility(req: LivePredictionRequest):
    return LiveRailwayService().compat.check_compatibility(
        live_context=req.live_context,
        user_supplied_features=req.user_supplied_features,
    )


@router.post("/predict/classification", summary="Calibrated delay classification from complete 40-feature vector")
def live_predict_classification(req: LivePredictionRequest):
    return LiveRailwayService().compat.predict_classification(
        model_key=req.model,
        live_context=req.live_context,
        user_supplied_features=req.user_supplied_features,
    )


@router.post("/predict/regression", summary="Conformal delay-duration prediction from complete 40-feature vector")
def live_predict_regression(req: LivePredictionRequest):
    return LiveRailwayService().compat.predict_regression(
        model_key=req.model,
        live_context=req.live_context,
        user_supplied_features=req.user_supplied_features,
        coverage_level=req.coverage_level,
    )


def _stream_live_pdf(db: Session) -> StreamingResponse:
    try:
        pdf_bytes = LiveRailwayPdfService().generate_pdf_bytes(db)
    except Exception as exc:
        logger.exception("Failed generating Live Railway Data PDF: %s", exc)
        raise AppException(
            "Unable to generate Live Railway Data PDF report.",
            status_code=500,
            error_code="LIVE_PDF_FAILED",
        ) from exc
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="RailAI_Live_Railway_Data_Report.pdf"',
            "Content-Length": str(len(pdf_bytes)),
            "Cache-Control": "no-store",
        },
    )


@router.post("/report/generate", summary="Generate & download RailAI_Live_Railway_Data_Report.pdf")
def live_pdf_post(db: Session = Depends(get_db)):
    return _stream_live_pdf(db)


@router.get("/report/generate", summary="Generate & download RailAI_Live_Railway_Data_Report.pdf (GET)")
def live_pdf_get(db: Session = Depends(get_db)):
    return _stream_live_pdf(db)
