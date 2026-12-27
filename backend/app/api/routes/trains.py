from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.services.train_service import TrainService
from app.utils.validators import validate_train_number

router = APIRouter(prefix="/trains", tags=["Train Information"])


@router.get("", summary="List real trains summarized from the Kaggle dataset")
async def list_trains(
    q: Optional[str] = Query(None),
    zone_abbr: Optional[str] = Query(None),
    train_type: Optional[str] = Query(None),
    min_avg_delay: Optional[float] = Query(None, ge=0),
    sort_by: Optional[str] = Query("journeys_recorded"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    return TrainService().list_trains(
        q=q,
        zone_abbr=zone_abbr,
        train_type=train_type,
        min_avg_delay=min_avg_delay,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get("/search", summary="Search trains by number, type, or zone")
async def search_trains(
    q: Optional[str] = Query(None),
    zone_abbr: Optional[str] = Query(None),
    train_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    return TrainService().list_trains(
        q=q,
        zone_abbr=zone_abbr,
        train_type=train_type,
        page=page,
        page_size=page_size,
    )


@router.get("/delays", summary="Trains sorted by highest average historical delay")
async def train_delays(
    min_avg_delay: float = Query(15.0, ge=0),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    return TrainService().list_trains(
        min_avg_delay=min_avg_delay,
        sort_by="avg_delay_minutes",
        sort_order="desc",
        page=page,
        page_size=page_size,
    )


@router.get("/history/{train_id}", summary="Historical journey records for a specific train number")
async def train_history(
    train_id: str,
    limit: int = Query(50, ge=1, le=200),
):
    valid_id = validate_train_number(train_id)
    return TrainService().get_train_history(valid_id, limit=limit)


@router.get("/{train_id}", summary="Aggregated dataset summary for a single train number")
async def train_detail(train_id: str):
    valid_id = validate_train_number(train_id)
    return TrainService().get_train(valid_id)
