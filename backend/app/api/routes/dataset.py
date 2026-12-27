from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.schemas.dataset import DatasetSearchRequest
from app.services.dataset_service import get_dataset_service
from app.utils.validators import validate_dataset_split, validate_journey_id

router = APIRouter(prefix="/dataset", tags=["Dataset Management"])


@router.get("/info", summary="Dataset metadata and file overview")
async def dataset_info():
    return get_dataset_service().get_info()


@router.get("/schema", summary="Dataset schema from ir_data_dictionary.csv")
async def dataset_schema():
    return {"items": get_dataset_service().get_schema()}


@router.get("/columns", summary="Train and test column names")
async def dataset_columns():
    return get_dataset_service().get_columns()


@router.get("/summary", summary="Descriptive dataset summary (no ML metrics)")
async def dataset_summary():
    return get_dataset_service().get_summary()


@router.get("/missing-values", summary="Missing-value summary over scanned rows")
async def dataset_missing_values():
    return {"items": get_dataset_service().get_missing_values()}


@router.get("/records", summary="Paginated dataset records with optional filters")
async def dataset_records(
    split: str = Query("train", description="Dataset split: train or test"),
    q: Optional[str] = Query(None, description="Search keyword"),
    train_number: Optional[str] = Query(None),
    train_type: Optional[str] = Query(None),
    zone_abbr: Optional[str] = Query(None),
    season: Optional[str] = Query(None),
    is_delayed: Optional[int] = Query(None, ge=0, le=1),
    min_delay_minutes: Optional[int] = Query(None, ge=0),
    max_delay_minutes: Optional[int] = Query(None, ge=0),
    year: Optional[int] = Query(None, ge=2018, le=2030),
    month: Optional[int] = Query(None, ge=1, le=12),
    source_station_category: Optional[str] = Query(None),
    destination_station_category: Optional[str] = Query(None),
    sort_by: Optional[str] = Query(None),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
):
    validated_split = validate_dataset_split(split)
    req = DatasetSearchRequest(
        split=validated_split,
        query=q,
        train_number=train_number,
        train_type=train_type,
        zone_abbr=zone_abbr,
        season=season,
        is_delayed=is_delayed,
        min_delay_minutes=min_delay_minutes,
        max_delay_minutes=max_delay_minutes,
        year=year,
        month=month,
        source_station_category=source_station_category,
        destination_station_category=destination_station_category,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    return get_dataset_service().search_records(req)


@router.get("/records/{record_id}", summary="Retrieve single journey record by journey_id")
async def dataset_record_detail(
    record_id: str,
    split: str = Query("train", description="Dataset split: train or test"),
):
    validated_split = validate_dataset_split(split)
    validated_id = validate_journey_id(record_id)
    return get_dataset_service().get_record_by_id(validated_id, split=validated_split)


@router.post("/search", summary="Advanced dataset record search with filtering and sorting")
async def dataset_search(body: DatasetSearchRequest):
    return get_dataset_service().search_records(body)
