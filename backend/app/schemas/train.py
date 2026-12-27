from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class TrainSummaryItem(BaseModel):
    train_number: str
    train_type: str
    zone: str
    zone_abbr: str
    distance_km: Optional[int] = None
    num_scheduled_stops: Optional[int] = None
    scheduled_travel_hours: Optional[float] = None
    traction_type: Optional[str] = None
    is_electrified: Optional[int] = None
    has_lhb_coaches: Optional[int] = None
    journeys_recorded: int
    delayed_count: int
    on_time_count: int
    avg_delay_minutes: float
    on_time_rate_pct: float
    top_delay_cause: Optional[str] = None
    delay_category: str
