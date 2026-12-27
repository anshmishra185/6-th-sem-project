from __future__ import annotations

import io

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.core.exceptions import AppException
from app.core.logging import logger
from app.services.regression_pdf_service import RegressionPdfService

router = APIRouter(prefix="/regression/report", tags=["Delay Duration Regression PDF Report"])

REPORT_FILENAME = "RailAI_Regression_Analysis_Report.pdf"


def _stream_report() -> StreamingResponse:
    try:
        pdf_bytes = RegressionPdfService().generate_pdf_bytes()
    except Exception as exc:
        logger.exception("Failed generating regression analysis PDF report: %s", exc)
        raise AppException(
            "Unable to generate regression analysis PDF report.",
            status_code=500,
            error_code="PDF_GENERATION_FAILED",
        ) from exc

    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{REPORT_FILENAME}"',
            "Content-Length": str(len(pdf_bytes)),
            "Cache-Control": "no-store",
        },
    )


@router.post(
    "/generate",
    summary="Generate & download the 20-page RailAI 2.0 Regression Analysis PDF Report",
)
async def generate_regression_pdf_post():
    return _stream_report()


@router.get(
    "/generate",
    summary="Generate & download the Regression Analysis PDF Report (GET convenience)",
)
async def generate_regression_pdf_get():
    return _stream_report()
