from __future__ import annotations

import io
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.logging import logger
from app.database.connection import get_db
from app.services.propagation.collector_service import ObservationCollectorService
from app.services.propagation.dataset_builder import PropagationDatasetBuilder
from app.services.propagation.engine import PropagationEngine
from app.services.propagation.importer_service import HistoricalPropagationImporter, get_required_schema_doc
from app.services.propagation.pdf_service import PropagationPdfService

router = APIRouter(prefix="/propagation", tags=["Phase 6 — Delay Propagation Analysis"])


class CollectionRunRequest(BaseModel):
    train_numbers: Optional[List[str]] = None
    journey_date: Optional[str] = None
    max_requests: int = Field(default=3, ge=1, le=10)
    reserve_credits: int = Field(default=50, ge=0, le=500)


@router.get("/health", summary="Phase 6 propagation analysis health & ML readiness")
def propagation_health(db: Session = Depends(get_db)):
    return PropagationEngine().health(db)


@router.get("/suitability", summary="10-metric data suitability audit & ML training eligibility")
def propagation_suitability(db: Session = Depends(get_db)):
    return PropagationDatasetBuilder().compute_suitability(db)


@router.get("/collection/status", summary="Quota-safe RailCore observation collector status & logs")
def propagation_collection_status(db: Session = Depends(get_db)):
    return ObservationCollectorService().status(db)


@router.post("/collection/run", summary="Run quota-safe live RailCore observation collection")
def propagation_collection_run(req: CollectionRunRequest, db: Session = Depends(get_db)):
    return ObservationCollectorService().collect(
        db,
        train_numbers=req.train_numbers,
        journey_date=req.journey_date,
        max_requests=req.max_requests,
        reserve_credits=req.reserve_credits,
    )


@router.get("/import/schema", summary="Required CSV/JSON schema for station-level historical imports")
def propagation_import_schema():
    return get_required_schema_doc()


@router.get("/imports", summary="History of imported station-level datasets & validation reports")
def propagation_list_imports(db: Session = Depends(get_db)):
    return HistoricalPropagationImporter().list_imports(db)


@router.post("/import", summary="Upload & strictly validate a genuine station-level CSV or JSON dataset")
async def propagation_import_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    raw = await file.read()
    if len(raw) > 20 * 1024 * 1024:
        raise AppException("Upload exceeds 20 MB limit.", status_code=413, error_code="FILE_TOO_LARGE")
    return HistoricalPropagationImporter().import_bytes(db, filename=file.filename or "upload.csv", raw_bytes=raw)


@router.post("/train", summary="Trigger propagation ML training (blocked until suitability audit passes)")
def propagation_train_gate(db: Session = Depends(get_db)):
    suit = PropagationDatasetBuilder().compute_suitability(db)
    if not suit["eligible_for_training"]:
        raise AppException(
            "ML training blocked: " + " ".join(suit["blockers"]),
            status_code=503,
            error_code="DATA_INSUFFICIENT",
            details=suit["remaining_data_requirements"],
        )
    raise AppException(
        "Dataset meets minimum volume thresholds. Automated multi-model training script invocation is pending explicit review.",
        status_code=501,
        error_code="TRAINING_REVIEW_REQUIRED",
    )


@router.get("/summary", summary="Propagation overview, data audit, stored runs & graph summary")
def propagation_summary(db: Session = Depends(get_db)):
    return PropagationEngine().summary(db)


@router.post("/ingest", summary="Sync & deduplicate verified live RailCore station observations")
def propagation_ingest(db: Session = Depends(get_db)):
    return PropagationEngine().ingest(db)


@router.get("/models", summary="Propagation ML model registry (honest DATA_INSUFFICIENT status)")
def propagation_models(db: Session = Depends(get_db)):
    return PropagationEngine().models_status(db)


@router.get("/models/status", summary="Propagation ML readiness status")
def propagation_models_status(db: Session = Depends(get_db)):
    return PropagationEngine().models_status(db)


@router.get("/stations", summary="Station-level observed delay statistics")
def propagation_stations(
    observed_only: bool = Query(default=True),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return PropagationEngine().list_stations(db, observed_only=observed_only, limit=limit)


@router.get("/stations/{station_code}/impact", summary="Detailed observed delay impact for one station")
def propagation_station_impact(station_code: str, db: Session = Depends(get_db)):
    return PropagationEngine().station_impact(db, station_code=station_code)


@router.get("/trains/{train_number}/timeline", summary="Station-to-station delay timeline for a train run")
def propagation_train_timeline(
    train_number: str,
    date: Optional[str] = Query(default=None, description="Optional journey date DD-MM-YYYY or YYYY-MM-DD"),
    stopping_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return PropagationEngine().train_timeline(
        db, train_number=train_number, journey_date=date, stopping_only=stopping_only
    )


@router.get("/trains/{train_number}/downstream-impact", summary="Observed downstream delay increases & recoveries")
def propagation_downstream_impact(
    train_number: str,
    date: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return PropagationEngine().downstream_impact(db, train_number=train_number, journey_date=date)


@router.get("/network", summary="Verified NetworkX railway station connectivity graph")
def propagation_network(db: Session = Depends(get_db)):
    return PropagationEngine().graph_svc.summarize(db)


@router.get("/analytics", summary="Overall propagation analytics & data audit")
def propagation_analytics(db: Session = Depends(get_db)):
    return PropagationEngine().data_suitability_audit(db)


@router.get("/comparison", summary="Propagation ML comparison (honest DATA_INSUFFICIENT status)")
def propagation_comparison(db: Session = Depends(get_db)):
    return PropagationEngine().models_status(db)


@router.post("/predict", summary="Predict downstream delay (HTTP 503 when DATA_INSUFFICIENT)")
def propagation_predict():
    PropagationEngine().reject_unavailable_ml("Downstream delay propagation ML prediction")


@router.get("/xai/global", summary="Propagation SHAP global explanations (honest DATA_INSUFFICIENT)")
def propagation_xai_global(db: Session = Depends(get_db)):
    audit = PropagationEngine().data_suitability_audit(db)
    return {
        "status": audit["ml_status"],
        "available": False,
        "reason": "No trained propagation ML models exist yet due to insufficient multi-journey station-level observations.",
        "minimum_ml_requirements": audit["minimum_ml_requirements"],
    }


@router.post("/xai/explain", summary="Propagation local SHAP explanation (HTTP 503 when DATA_INSUFFICIENT)")
def propagation_xai_explain():
    PropagationEngine().reject_unavailable_ml("Propagation SHAP local explanation")


@router.get("/reliability", summary="Propagation conformal interval reliability (honest DATA_INSUFFICIENT)")
def propagation_reliability(db: Session = Depends(get_db)):
    audit = PropagationEngine().data_suitability_audit(db)
    return {
        "status": audit["ml_status"],
        "available": False,
        "reason": "Conformal prediction intervals require calibrated propagation ML models and held-out multi-journey residuals.",
        "minimum_ml_requirements": audit["minimum_ml_requirements"],
    }


def _stream_prop_pdf(db: Session, train: str) -> StreamingResponse:
    try:
        pdf_bytes = PropagationPdfService().generate_pdf_bytes(db, train_number=train)
    except Exception as exc:
        logger.exception("Failed generating Propagation PDF: %s", exc)
        raise AppException(
            "Unable to generate Train Delay Propagation PDF report.",
            status_code=500,
            error_code="PROPAGATION_PDF_FAILED",
        ) from exc
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="RailAI_Delay_Propagation_Report.pdf"',
            "Content-Length": str(len(pdf_bytes)),
            "Cache-Control": "no-store",
        },
    )


@router.post("/report/generate", summary="Generate & download RailAI_Delay_Propagation_Report.pdf")
def propagation_pdf_post(
    train: str = Query(default="12951"),
    db: Session = Depends(get_db),
):
    return _stream_prop_pdf(db, train)


@router.get("/report/generate", summary="Generate & download RailAI_Delay_Propagation_Report.pdf (GET)")
def propagation_pdf_get(
    train: str = Query(default="12951"),
    db: Session = Depends(get_db),
):
    return _stream_prop_pdf(db, train)
