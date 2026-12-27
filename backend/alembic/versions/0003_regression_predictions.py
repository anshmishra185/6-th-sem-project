"""Add regression_predictions history table (keeps predicted and observed delays strictly separate)."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_regression_predictions"
down_revision: Union[str, None] = "0002_model_registry"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "regression_predictions",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("model_key", sa.String(length=40), nullable=False),
        sa.Column("model_name", sa.String(length=100), nullable=False),
        sa.Column("model_version", sa.String(length=30), nullable=False),
        sa.Column("train_number", sa.String(length=20), nullable=True),
        sa.Column("predicted_delay_minutes", sa.Float(), nullable=False),
        sa.Column("observed_delay_minutes", sa.Float(), nullable=True),
        sa.Column("prediction_type", sa.String(length=30), nullable=False, server_default="regression"),
        sa.Column("request_payload", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_regression_predictions_id", "regression_predictions", ["id"])
    op.create_index("ix_regression_predictions_model_key", "regression_predictions", ["model_key"])
    op.create_index("ix_regression_predictions_train_number", "regression_predictions", ["train_number"])
    op.create_index("ix_regression_predictions_created_at", "regression_predictions", ["created_at"])


def downgrade() -> None:
    op.drop_table("regression_predictions")
