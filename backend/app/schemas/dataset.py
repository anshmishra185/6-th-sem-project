from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ColumnSchemaItem(BaseModel):
    column: str
    data_type: str
    description: str
    present_in_train: bool = True
    present_in_test: bool = True


class DatasetFileInfo(BaseModel):
    split: str
    file_name: str
    exists: bool
    file_size_bytes: int
    file_size_mb: float
    column_count: int
    scanned_rows: int


class DatasetInfoResponse(BaseModel):
    dataset_name: str = "Indian Railways: Predict Train Delay (Kaggle)"
    dataset_dir: str
    dictionary_available: bool
    files: List[DatasetFileInfo]
    max_analytics_rows: int
    note: str


class DatasetSearchRequest(BaseModel):
    split: str = Field(default="train", pattern="^(train|test)$")
    query: Optional[str] = None
    train_number: Optional[str] = None
    train_type: Optional[str] = None
    zone_abbr: Optional[str] = None
    season: Optional[str] = None
    is_delayed: Optional[int] = Field(default=None, ge=0, le=1)
    min_delay_minutes: Optional[int] = Field(default=None, ge=0)
    max_delay_minutes: Optional[int] = Field(default=None, ge=0)
    year: Optional[int] = Field(default=None, ge=2018, le=2030)
    month: Optional[int] = Field(default=None, ge=1, le=12)
    source_station_category: Optional[str] = None
    destination_station_category: Optional[str] = None
    sort_by: Optional[str] = None
    sort_order: str = Field(default="asc", pattern="^(asc|desc)$")
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=200)


class MissingValueSummaryItem(BaseModel):
    column: str
    missing_count: int
    missing_pct: float
    scanned_rows: int


class DatasetRecordDetailResponse(BaseModel):
    split: str
    record_id: str
    record: Dict[str, Any]
