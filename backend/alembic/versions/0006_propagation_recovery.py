"""Add Phase 6 data recovery tables (collection logs & historical dataset imports)."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_propagation_recovery"
down_revision: Union[str, None] = "0005_delay_propagation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "observation_collection_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=False),
        sa.Column("journey_date", sa.String(length=20), nullable=False),
        sa.Column("provider", sa.String(length=60), nullable=False),
        sa.Column("request_id", sa.String(length=80), nullable=True),
        sa.Column("credits_remaining", sa.Integer(), nullable=True),
        sa.Column("total_stations", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("observed_stations", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reported_stations", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_observation_collection_logs_id", "observation_collection_logs", ["id"])
    op.create_index("ix_observation_collection_logs_train_number", "observation_collection_logs", ["train_number"])
    op.create_index("ix_observation_collection_logs_journey_date", "observation_collection_logs", ["journey_date"])
    op.create_index("ix_observation_collection_logs_collected_at", "observation_collection_logs", ["collected_at"])

    op.create_table(
        "imported_propagation_datasets",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("file_format", sa.String(length=16), nullable=False),
        sa.Column("rows_received", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_valid", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_rejected", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duplicates_skipped", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("journeys_imported", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reported_rows_imported", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("validation_report_json", sa.JSON(), nullable=True),
        sa.Column("imported_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_imported_propagation_datasets_id", "imported_propagation_datasets", ["id"])
    op.create_index("ix_imported_propagation_datasets_imported_at", "imported_propagation_datasets", ["imported_at"])


def downgrade() -> None:
    op.drop_table("imported_propagation_datasets")
    op.drop_table("observation_collection_logs")
