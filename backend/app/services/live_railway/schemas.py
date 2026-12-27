from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

FreshnessStatus = Literal["fresh", "cached_fresh", "stale", "expired", "unavailable"]
ProviderState = Literal[
    "CONNECTED",
    "DISCONNECTED",
    "NOT_CONFIGURED",
    "AUTHENTICATION_FAILED",
    "CONNECTION_FAILED",
    "RATE_LIMITED",
    "INVALID_RESPONSE",
    "PROVIDER_UNAVAILABLE",
    "connected",
    "disconnected",
    "not_configured",
    "rate_limited",
    "error",
    "disabled",
]


class ProviderStatusInfo(BaseModel):
    source_key: str
    display_name: str
    source_type: Literal["railway", "weather"]
    is_configured: bool
    connected: bool
    status: ProviderState
    missing_env_vars: List[str] = Field(default_factory=list)
    configuration_hint: Optional[str] = None
    base_url: Optional[str] = None
    docs_url: Optional[str] = None
    auth_required: bool = True
    free_tier_note: Optional[str] = None
    rate_limit_note: Optional[str] = None
    message: str
    last_checked_at_utc: Optional[str] = None
    last_checked_at_ist: Optional[str] = None
    last_success_at_utc: Optional[str] = None
    last_success_at_ist: Optional[str] = None
    last_error: Optional[str] = None
    last_request_id: Optional[str] = None
    last_latency_ms: Optional[int] = None
    plan: Optional[str] = None
    credits_remaining: Optional[int] = None
    rate_limit_limit: Optional[int] = None
    rate_limit_remaining: Optional[int] = None
    rate_limit_day_remaining: Optional[int] = None
    rate_limit_reset: Optional[str] = None


class NormalisedTrainSummary(BaseModel):
    train_number: str
    train_name: Optional[str] = None
    source_station: Optional[str] = None
    destination_station: Optional[str] = None
    scheduled_departure: Optional[str] = None
    scheduled_arrival: Optional[str] = None
    journey_date: Optional[str] = None
    data_source: str
    is_live: bool = False
    freshness_status: FreshnessStatus = "unavailable"
    retrieved_at_utc: Optional[str] = None
    retrieved_at_ist: Optional[str] = None
    request_id: Optional[str] = None
    credits_remaining: Optional[int] = None


class NormalisedRunningStatus(BaseModel):
    train_number: str
    train_name: Optional[str] = None
    journey_date: Optional[str] = None
    current_station_code: Optional[str] = None
    current_station_name: Optional[str] = None
    last_reported_station: Optional[str] = None
    next_station: Optional[str] = None
    running_status: Optional[str] = None
    reported_delay_minutes: Optional[float] = None
    # Strictly separated timing semantics
    scheduled_departure: Optional[str] = None
    actual_departure: Optional[str] = None
    scheduled_arrival: Optional[str] = None
    actual_arrival: Optional[str] = None
    estimated_arrival: Optional[str] = None
    data_source: str
    is_live: bool = False
    freshness_status: FreshnessStatus = "unavailable"
    observed_at_utc: Optional[str] = None
    observed_at_ist: Optional[str] = None
    retrieved_at_utc: Optional[str] = None
    retrieved_at_ist: Optional[str] = None
    age_seconds: Optional[int] = None
    request_id: Optional[str] = None
    credits_remaining: Optional[int] = None
    provider_freshness: Optional[Dict[str, Any]] = None
    progress_percent: Optional[float] = None
    speed_kmph: Optional[float] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    confidence: Optional[str] = None
    stations: Optional[List[Dict[str, Any]]] = None


class NormalisedStationEvent(BaseModel):
    station_code: str
    station_name: Optional[str] = None
    train_number: str
    train_name: Optional[str] = None
    scheduled_arrival: Optional[str] = None
    actual_arrival: Optional[str] = None
    scheduled_departure: Optional[str] = None
    actual_departure: Optional[str] = None
    reported_delay_minutes: Optional[float] = None
    platform: Optional[str] = None
    data_source: str
    is_live: bool = False
    freshness_status: FreshnessStatus = "unavailable"
    observed_at_utc: Optional[str] = None
    retrieved_at_utc: Optional[str] = None


class ScheduleStop(BaseModel):
    stop_sequence: int
    station_code: str
    station_name: Optional[str] = None
    scheduled_arrival: Optional[str] = None
    scheduled_departure: Optional[str] = None
    halt_minutes: Optional[int] = None
    day_number: Optional[int] = None
    distance_km: Optional[float] = None


class NormalisedSchedule(BaseModel):
    train_number: str
    train_name: Optional[str] = None
    source_station: Optional[str] = None
    destination_station: Optional[str] = None
    stops: List[ScheduleStop] = Field(default_factory=list)
    data_source: str
    is_live: bool = False
    freshness_status: FreshnessStatus = "unavailable"
    retrieved_at_utc: Optional[str] = None
    retrieved_at_ist: Optional[str] = None
    request_id: Optional[str] = None
    credits_remaining: Optional[int] = None


class StationWeatherPayload(BaseModel):
    available: bool
    station_code: str
    station_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    temperature_c: Optional[float] = None
    apparent_temperature_c: Optional[float] = None
    relative_humidity_pct: Optional[float] = None
    precipitation_mm: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    visibility_m: Optional[float] = None
    weather_code: Optional[int] = None
    condition_label: Optional[str] = None
    is_day: Optional[bool] = None
    provider: str
    attribution: Optional[str] = None
    is_live: bool = False
    freshness_status: FreshnessStatus = "unavailable"
    observed_at_utc: Optional[str] = None
    observed_at_ist: Optional[str] = None
    retrieved_at_utc: Optional[str] = None
    retrieved_at_ist: Optional[str] = None
    age_seconds: Optional[int] = None
    ml_schema_note: str = (
        "Live weather metrics (temperature, precipitation, wind speed) are operational context only "
        "and are NOT input columns in the trained 40-feature RailAI 2.0 ML models."
    )
    message: Optional[str] = None


class LivePredictionRequest(BaseModel):
    model: Literal["catboost", "xgboost", "lightgbm"] = "catboost"
    coverage_level: float = 0.90
    live_context: Dict[str, Any] = Field(default_factory=dict)
    user_supplied_features: Dict[str, Any] = Field(default_factory=dict)
