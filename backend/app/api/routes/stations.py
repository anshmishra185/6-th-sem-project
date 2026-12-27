from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.services.station_service import StationService
from app.utils.validators import validate_station_category

router = APIRouter(prefix="/stations", tags=["Station Categories"])


@router.get("", summary="List station category aggregations (A1–E) present in dataset")
async def list_stations(
    q: Optional[str] = Query(None),
    zone_abbr: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("total_journeys"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    return StationService().list_stations(
        q=q,
        zone_abbr=zone_abbr,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get("/search", summary="Search station categories by tier or observed zone")
async def search_stations(
    q: Optional[str] = Query(None),
    zone_abbr: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    return StationService().list_stations(q=q, zone_abbr=zone_abbr, page=page, page_size=page_size)


@router.get("/history/{station_id}", summary="Journey records matching a station category (A1–E)")
async def station_history(
    station_id: str,
    limit: int = Query(50, ge=1, le=200),
):
    valid_cat = validate_station_category(station_id)
    return StationService().get_station_history(valid_cat, limit=limit)


@router.get("/{station_id}", summary="Single station category summary (A1–E)")
async def station_detail(station_id: str):
    valid_cat = validate_station_category(station_id)
    return StationService().get_station(valid_cat)
