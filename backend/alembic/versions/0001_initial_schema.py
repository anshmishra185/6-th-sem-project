"""Initial RailAI 2.0 backend schema (no ML tables)."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("role", sa.String(length=50), nullable=False, server_default="analyst"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "dataset_metadata",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("dataset_name", sa.String(length=120), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_path", sa.Text(), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("column_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("scanned_rows", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("estimated_total_rows", sa.Integer(), nullable=True),
        sa.Column("columns_json", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="available"),
        sa.Column("last_indexed_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("dataset_name"),
    )
    op.create_index("ix_dataset_metadata_id", "dataset_metadata", ["id"])

    op.create_table(
        "prediction_request_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("endpoint", sa.String(length=120), nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=True),
        sa.Column("request_payload", sa.JSON(), nullable=False),
        sa.Column("service_status", sa.String(length=40), nullable=False, server_default="not_configured"),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_prediction_request_logs_id", "prediction_request_logs", ["id"])
    op.create_index("ix_prediction_request_logs_endpoint", "prediction_request_logs", ["endpoint"])
    op.create_index("ix_prediction_request_logs_train_number", "prediction_request_logs", ["train_number"])
    op.create_index("ix_prediction_request_logs_created_at", "prediction_request_logs", ["created_at"])

    op.create_table(
        "api_activity_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("method", sa.String(length=10), nullable=False),
        sa.Column("path", sa.String(length=255), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("client_ip", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_api_activity_logs_id", "api_activity_logs", ["id"])
    op.create_index("ix_api_activity_method_path", "api_activity_logs", ["method", "path"])
    op.create_index("ix_api_activity_logs_created_at", "api_activity_logs", ["created_at"])

    op.create_table(
        "system_config",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("key", sa.String(length=100), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_system_config_id", "system_config", ["id"])
    op.create_index("ix_system_config_key", "system_config", ["key"], unique=True)


def downgrade() -> None:
    op.drop_table("system_config")
    op.drop_table("api_activity_logs")
    op.drop_table("prediction_request_logs")
    op.drop_table("dataset_metadata")
    op.drop_table("users")
