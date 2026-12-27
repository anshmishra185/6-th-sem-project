from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="analyst", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    prediction_logs: Mapped[list["PredictionRequestLog"]] = relationship(
        back_populates="user"
    )


class DatasetMetadata(Base):
    __tablename__ = "dataset_metadata"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    dataset_name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(Text, nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    column_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    scanned_rows: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_total_rows: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    columns_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(40), default="available", nullable=False)
    last_indexed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PredictionRequestLog(Base):
    """Stores API requests received by placeholder prediction routes (NO fabricated predictions)."""

    __tablename__ = "prediction_request_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    endpoint: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    train_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True, index=True)
    request_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    service_status: Mapped[str] = mapped_column(
        String(40), default="not_configured", nullable=False
    )
    message: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)

    user: Mapped[Optional["User"]] = relationship(back_populates="prediction_logs")


class ApiActivityLog(Base):
    __tablename__ = "api_activity_logs"
    __table_args__ = (
        Index("ix_api_activity_method_path", "method", "path"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    method: Mapped[str] = mapped_column(String(10), nullable=False)
    path: Mapped[str] = mapped_column(String(255), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    client_ip: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class SystemConfig(Base):
    __tablename__ = "system_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class ModelRegistryEntry(Base):
    """Stores metadata & verified metrics for trained models (NO binary blobs in DB)."""

    __tablename__ = "model_registry"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    model_key: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    version: Mapped[str] = mapped_column(String(30), nullable=False)
    task: Mapped[str] = mapped_column(String(40), default="classification", nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="loaded", nullable=False)
    is_calibrated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    metrics_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    trained_at: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class RegressionPredictionLog(Base):
    """Persists delay-duration regression predictions strictly separate from actual observed delays."""

    __tablename__ = "regression_predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    model_key: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    model_version: Mapped[str] = mapped_column(String(30), nullable=False)
    train_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True, index=True)
    predicted_delay_minutes: Mapped[float] = mapped_column(nullable=False)
    # Strictly NULL for model inference — NEVER store a predicted delay as an actual observed delay
    observed_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    prediction_type: Mapped[str] = mapped_column(String(30), default="regression", nullable=False)
    request_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


# ---------------------------------------------------------------------------
# Phase 5: Live Railway & Weather Data Tables
# ---------------------------------------------------------------------------

class RailwayDataSource(Base):
    """Tracks configured external railway & weather data providers and health status (NO secrets)."""

    __tablename__ = "railway_data_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_key: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    source_type: Mapped[str] = mapped_column(String(30), nullable=False)  # railway | weather
    is_configured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="not_configured", nullable=False)
    base_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    docs_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_success_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class LiveTrainStatus(Base):
    """Stores normalised live train running status retrieved from authorised providers only."""

    __tablename__ = "live_train_status"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    train_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    train_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    journey_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True, index=True)
    current_station_code: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    current_station_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    last_reported_station: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    next_station: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    running_status: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    reported_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    scheduled_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actual_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    scheduled_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actual_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    estimated_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    data_source: Mapped[str] = mapped_column(String(80), nullable=False)
    raw_summary_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class LiveStationEvent(Base):
    """Stores station-level arrival/departure events from authorised railway providers."""

    __tablename__ = "live_station_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    station_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    station_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    train_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    train_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    scheduled_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actual_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    scheduled_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actual_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    reported_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    platform: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    data_source: Mapped[str] = mapped_column(String(80), nullable=False)
    observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class LiveTrainSchedule(Base):
    """Stores normalised train route schedules fetched from authorised providers."""

    __tablename__ = "live_train_schedules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    train_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    train_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    source_station: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    destination_station: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    stops_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    data_source: Mapped[str] = mapped_column(String(80), nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class WeatherObservation(Base):
    """Stores real weather observations near Indian railway stations (Open-Meteo / OpenWeatherMap)."""

    __tablename__ = "weather_observations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    station_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    station_name: Mapped[str] = mapped_column(String(120), nullable=False)
    latitude: Mapped[float] = mapped_column(nullable=False)
    longitude: Mapped[float] = mapped_column(nullable=False)
    temperature_c: Mapped[Optional[float]] = mapped_column(nullable=True)
    apparent_temperature_c: Mapped[Optional[float]] = mapped_column(nullable=True)
    relative_humidity_pct: Mapped[Optional[float]] = mapped_column(nullable=True)
    precipitation_mm: Mapped[Optional[float]] = mapped_column(nullable=True)
    wind_speed_kmh: Mapped[Optional[float]] = mapped_column(nullable=True)
    visibility_m: Mapped[Optional[float]] = mapped_column(nullable=True)
    weather_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    condition_label: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_day: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


# ---------------------------------------------------------------------------
# Phase 6: Train Delay Propagation Analysis Tables
# ---------------------------------------------------------------------------

class PropagationObservation(Base):
    """Deduplicated station-level observations extracted from verified live railway runs."""

    __tablename__ = "propagation_observations"
    __table_args__ = (
        Index(
            "ix_prop_obs_unique_run_seq",
            "train_number",
            "journey_date",
            "station_sequence",
            unique=True,
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    train_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    train_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    journey_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    station_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    station_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    station_sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    day_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    distance_km: Mapped[Optional[float]] = mapped_column(nullable=True)
    is_stopping: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_arrived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_departed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    timing_basis: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    scheduled_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    observed_arrival: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    scheduled_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    observed_departure: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    arrival_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    departure_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    previous_station_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    delay_change_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    dwell_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(nullable=True)
    data_source: Mapped[str] = mapped_column(String(60), nullable=False)
    is_observed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class StationImpactAnalytic(Base):
    """Aggregated descriptive station-level delay statistics from real observed propagation rows."""

    __tablename__ = "station_impact_analytics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    station_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    station_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    total_entries: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    observed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_basis_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    delay_increases: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    delay_decreases: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    delay_unchanged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    avg_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    median_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    std_delay_minutes: Mapped[Optional[float]] = mapped_column(nullable=True)
    affected_journeys: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    data_completeness_pct: Mapped[float] = mapped_column(default=0.0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class PropagationModelMetadata(Base):
    """Honest registry for propagation ML models (tracks DATA_INSUFFICIENT status until trainable)."""

    __tablename__ = "propagation_model_metadata"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    model_key: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    version: Mapped[str] = mapped_column(String(30), default="0.0", nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="DATA_INSUFFICIENT", nullable=False)
    target_definition: Mapped[str] = mapped_column(Text, nullable=False)
    metrics_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    reason: Mapped[Text] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class ObservationCollectionLog(Base):
    """Audit log of quota-safe live RailCore observation collection runs."""

    __tablename__ = "observation_collection_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    train_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    journey_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(60), nullable=False)
    request_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    credits_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_stations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    observed_stations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_stations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    collected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)


class ImportedPropagationDataset(Base):
    """Audit & validation report for user-imported historical station-level CSV/JSON datasets."""

    __tablename__ = "imported_propagation_datasets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_format: Mapped[str] = mapped_column(String(16), nullable=False)
    rows_received: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rows_valid: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rows_rejected: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    duplicates_skipped: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    journeys_imported: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_rows_imported: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    validation_report_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    imported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)
