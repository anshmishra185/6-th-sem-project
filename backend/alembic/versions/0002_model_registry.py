"""Add model_registry metadata table (no binary model blobs)."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_model_registry"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "model_registry",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("model_key", sa.String(length=40), nullable=False),
        sa.Column("model_name", sa.String(length=100), nullable=False),
        sa.Column("version", sa.String(length=30), nullable=False),
        sa.Column("task", sa.String(length=40), nullable=False, server_default="classification"),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="loaded"),
        sa.Column("is_calibrated", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("metrics_json", sa.JSON(), nullable=True),
        sa.Column("trained_at", sa.String(length=64), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("model_key"),
    )
    op.create_index("ix_model_registry_id", "model_registry", ["id"])
    op.create_index("ix_model_registry_model_key", "model_registry", ["model_key"], unique=True)


def downgrade() -> None:
    op.drop_table("model_registry")
