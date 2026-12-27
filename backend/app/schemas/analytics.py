from __future__ import annotations

from typing import Any, Dict, List

from pydantic import BaseModel


class AnalyticsOverviewResponse(BaseModel):
    scanned_rows: int
    total_delayed_journeys: int
    total_on_time_journeys: int
    historical_on_time_pct: float
    avg_delay_minutes: float
    avg_delayed_only_minutes: float
    max_delay_minutes: int
    unique_trains_in_sample: int
    unique_zones: int
    top_delay_causes: List[Dict[str, Any]]
    data_note: str
    source: str = "dataset"
