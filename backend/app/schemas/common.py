from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class ApiMeta(BaseModel):
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    source: str = "dataset"


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool
    meta: Dict[str, Any] = Field(default_factory=dict)


class PlaceholderServiceResponse(BaseModel):
    status: str = "not_configured"
    configured: bool = False
    available: bool = False
    message: str
    endpoint: str
    request_logged: bool = False
    details: Dict[str, Any] = Field(default_factory=dict)
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class HealthResponse(BaseModel):
    status: str
    version: str
    environment: str
    database_connected: bool
    dataset_available: bool
    ml_configured: bool = False
    models_loaded: Dict[str, bool] = Field(
        default_factory=lambda: {
            "classification": False,
            "regression": False,
            "propagation": False,
        }
    )
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
