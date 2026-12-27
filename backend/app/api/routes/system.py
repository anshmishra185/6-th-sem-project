from __future__ import annotations

from fastapi import APIRouter

from app.schemas.common import HealthResponse
from app.services.system_service import SystemService

router = APIRouter(tags=["System"])
_service = SystemService()


@router.get("/health", response_model=HealthResponse, summary="Backend health probe")
async def health() -> HealthResponse:
    return HealthResponse(**_service.health())


@router.get("/system/status", summary="Detailed backend, database & ML placeholder status")
async def system_status():
    return _service.status()


@router.get("/system/info", summary="API metadata and strict scope policy")
async def system_info():
    return _service.info()


@router.get("/system/dataset-status", summary="Kaggle dataset availability and file status")
async def dataset_status():
    return _service.dataset_status()
