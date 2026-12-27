"""Add Phase 6 train delay propagation analysis tables."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_delay_propagation"
down_revision: Union[str, None] = "0004_live_railway_data"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "propagation_observations",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=False),
        sa.Column("train_name", sa.String(length=160), nullable=True),
        sa.Column("journey_date", sa.String(length=20), nullable=False),
        sa.Column("station_code", sa.String(length=16), nullable=False),
        sa.Column("station_name", sa.String(length=120), nullable=True),
        sa.Column("station_sequence", sa.Integer(), nullable=False),
        sa.Column("day_number", sa.Integer(), nullable=True),
        sa.Column("distance_km", sa.Float(), nullable=True),
        sa.Column("is_stopping", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_arrived", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_departed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("timing_basis", sa.String(length=40), nullable=True),
        sa.Column("scheduled_arrival", sa.String(length=64), nullable=True),
        sa.Column("observed_arrival", sa.String(length=64), nullable=True),
        sa.Column("scheduled_departure", sa.String(length=64), nullable=True),
        sa.Column("observed_departure", sa.String(length=64), nullable=True),
        sa.Column("arrival_delay_minutes", sa.Float(), nullable=True),
        sa.Column("departure_delay_minutes", sa.Float(), nullable=True),
        sa.Column("delay_minutes", sa.Float(), nullable=True),
        sa.Column("previous_station_delay_minutes", sa.Float(), nullable=True),
        sa.Column("delay_change_minutes", sa.Float(), nullable=True),
        sa.Column("dwell_minutes", sa.Float(), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("data_source", sa.String(length=60), nullable=False),
        sa.Column("is_observed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_propagation_observations_id", "propagation_observations", ["id"])
    op.create_index("ix_propagation_observations_train_number", "propagation_observations", ["train_number"])
    op.create_index("ix_propagation_observations_journey_date", "propagation_observations", ["journey_date"])
    op.create_index("ix_propagation_observations_station_code", "propagation_observations", ["station_code"])
    op.create_index("ix_propagation_observations_retrieved_at", "propagation_observations", ["retrieved_at"])
    op.create_index(
        "ix_prop_obs_unique_run_seq",
        "propagation_observations",
        ["train_number", "journey_date", "station_sequence"],
        unique=True,
    )

    op.create_table(
        "station_impact_analytics",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("station_code", sa.String(length=16), nullable=False, unique=True),
        sa.Column("station_name", sa.String(length=120), nullable=True),
        sa.Column("total_entries", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("observed_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reported_basis_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("delay_increases", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("delay_decreases", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("delay_unchanged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("avg_delay_minutes", sa.Float(), nullable=True),
        sa.Column("median_delay_minutes", sa.Float(), nullable=True),
        sa.Column("std_delay_minutes", sa.Float(), nullable=True),
        sa.Column("affected_journeys", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("data_completeness_pct", sa.Float(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_station_impact_analytics_id", "station_impact_analytics", ["id"])
    op.create_index("ix_station_impact_analytics_station_code", "station_impact_analytics", ["station_code"])

    op.create_table(
        "propagation_model_metadata",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("model_key", sa.String(length=60), nullable=False, unique=True),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("version", sa.String(length=30), nullable=False, server_default="0.0"),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="DATA_INSUFFICIENT"),
        sa.Column("target_definition", sa.Text(), nullable=False),
        sa.Column("metrics_json", sa.JSON(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_propagation_model_metadata_id", "propagation_model_metadata", ["id"])
    op.create_index("ix_propagation_model_metadata_model_key", "propagation_model_metadata", ["model_key"])


def downgrade() -> None:
    op.drop_table("propagation_model_metadata")
    op.drop_table("station_impact_analytics")
    op.drop_table("propagation_observations")
