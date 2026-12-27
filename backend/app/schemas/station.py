from __future__ import annotations

from typing import List

from pydantic import BaseModel


class StationCategoryItem(BaseModel):
    station_id: str
    category: str
    label: str
    origin_journeys: int
    destination_journeys: int
    total_journeys: int
    avg_origin_delay_min: float
    avg_destination_delay_min: float
    origin_on_time_pct: float
    zones_observed: List[str]
    data_note: str
