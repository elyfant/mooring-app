"""mooring_components.long_name

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-03

A fuller description alongside `short_name` (used for schematic/table
labels) and `name`. Not surfaced in the UI yet.
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "mooring_components",
        sa.Column("long_name", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("mooring_components", "long_name")
