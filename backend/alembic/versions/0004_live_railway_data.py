"""Add Phase 5 live railway and weather data integration tables."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_live_railway_data"
down_revision: Union[str, None] = "0003_regression_predictions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "railway_data_sources",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("source_key", sa.String(length=60), nullable=False, unique=True),
        sa.Column("display_name", sa.String(length=120), nullable=False),
        sa.Column("source_type", sa.String(length=30), nullable=False),
        sa.Column("is_configured", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="not_configured"),
        sa.Column("base_url", sa.String(length=255), nullable=True),
        sa.Column("docs_url", sa.String(length=255), nullable=True),
        sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_success_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_railway_data_sources_id", "railway_data_sources", ["id"])
    op.create_index("ix_railway_data_sources_source_key", "railway_data_sources", ["source_key"])

    op.create_table(
        "live_train_status",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=False),
        sa.Column("train_name", sa.String(length=160), nullable=True),
        sa.Column("journey_date", sa.String(length=20), nullable=True),
        sa.Column("current_station_code", sa.String(length=16), nullable=True),
        sa.Column("current_station_name", sa.String(length=120), nullable=True),
        sa.Column("last_reported_station", sa.String(length=120), nullable=True),
        sa.Column("next_station", sa.String(length=120), nullable=True),
        sa.Column("running_status", sa.String(length=80), nullable=True),
        sa.Column("reported_delay_minutes", sa.Float(), nullable=True),
        sa.Column("scheduled_departure", sa.String(length=64), nullable=True),
        sa.Column("actual_departure", sa.String(length=64), nullable=True),
        sa.Column("scheduled_arrival", sa.String(length=64), nullable=True),
        sa.Column("actual_arrival", sa.String(length=64), nullable=True),
        sa.Column("estimated_arrival", sa.String(length=64), nullable=True),
        sa.Column("data_source", sa.String(length=80), nullable=False),
        sa.Column("raw_summary_json", sa.JSON(), nullable=True),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_live_train_status_id", "live_train_status", ["id"])
    op.create_index("ix_live_train_status_train_number", "live_train_status", ["train_number"])
    op.create_index("ix_live_train_status_journey_date", "live_train_status", ["journey_date"])
    op.create_index("ix_live_train_status_retrieved_at", "live_train_status", ["retrieved_at"])

    op.create_table(
        "live_station_events",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("station_code", sa.String(length=16), nullable=False),
        sa.Column("station_name", sa.String(length=120), nullable=True),
        sa.Column("train_number", sa.String(length=20), nullable=False),
        sa.Column("train_name", sa.String(length=160), nullable=True),
        sa.Column("scheduled_arrival", sa.String(length=64), nullable=True),
        sa.Column("actual_arrival", sa.String(length=64), nullable=True),
        sa.Column("scheduled_departure", sa.String(length=64), nullable=True),
        sa.Column("actual_departure", sa.String(length=64), nullable=True),
        sa.Column("reported_delay_minutes", sa.Float(), nullable=True),
        sa.Column("platform", sa.String(length=20), nullable=True),
        sa.Column("data_source", sa.String(length=80), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_live_station_events_id", "live_station_events", ["id"])
    op.create_index("ix_live_station_events_station_code", "live_station_events", ["station_code"])
    op.create_index("ix_live_station_events_train_number", "live_station_events", ["train_number"])
    op.create_index("ix_live_station_events_retrieved_at", "live_station_events", ["retrieved_at"])

    op.create_table(
        "live_train_schedules",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=False),
        sa.Column("train_name", sa.String(length=160), nullable=True),
        sa.Column("source_station", sa.String(length=120), nullable=True),
        sa.Column("destination_station", sa.String(length=120), nullable=True),
        sa.Column("stops_json", sa.JSON(), nullable=False),
        sa.Column("data_source", sa.String(length=80), nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_live_train_schedules_id", "live_train_schedules", ["id"])
    op.create_index("ix_live_train_schedules_train_number", "live_train_schedules", ["train_number"])
    op.create_index("ix_live_train_schedules_retrieved_at", "live_train_schedules", ["retrieved_at"])

    op.create_table(
        "weather_observations",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("station_code", sa.String(length=16), nullable=False),
        sa.Column("station_name", sa.String(length=120), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("temperature_c", sa.Float(), nullable=True),
        sa.Column("apparent_temperature_c", sa.Float(), nullable=True),
        sa.Column("relative_humidity_pct", sa.Float(), nullable=True),
        sa.Column("precipitation_mm", sa.Float(), nullable=True),
        sa.Column("wind_speed_kmh", sa.Float(), nullable=True),
        sa.Column("visibility_m", sa.Float(), nullable=True),
        sa.Column("weather_code", sa.Integer(), nullable=True),
        sa.Column("condition_label", sa.String(length=100), nullable=True),
        sa.Column("is_day", sa.Boolean(), nullable=True),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_weather_observations_id", "weather_observations", ["id"])
    op.create_index("ix_weather_observations_station_code", "weather_observations", ["station_code"])
    op.create_index("ix_weather_observations_retrieved_at", "weather_observations", ["retrieved_at"])


def downgrade() -> None:
    op.drop_table("weather_observations")
    op.drop_table("live_train_schedules")
    op.drop_table("live_station_events")
    op.drop_table("live_train_status")
    op.drop_table("railway_data_sources")
