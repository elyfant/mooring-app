"""mooring_elements carry a full spec; component_id is provenance only

Revision ID: 0002
Revises: 0001
Create Date: 2026-09-06

A saved design must round-trip exactly — including elements the user typed in
that aren't in the catalogue. So `mooring_elements` now stores the resolved
element as `spec` (jsonb); `component_id` becomes a nullable provenance FK
(`ON DELETE SET NULL`), and the per-column overrides are folded into `spec`.
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "mooring_elements",
        sa.Column(
            "spec",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default="{}",
        ),
    )
    op.alter_column("mooring_elements", "spec", server_default=None)

    op.drop_constraint(
        "fk_mooring_elements_component_id_mooring_components",
        "mooring_elements",
        type_="foreignkey",
    )
    op.alter_column("mooring_elements", "component_id", nullable=True)
    op.create_foreign_key(
        "fk_mooring_elements_component_id_mooring_components",
        "mooring_elements",
        "mooring_components",
        ["component_id"],
        ["id"],
        ondelete="SET NULL",
    )

    op.drop_column("mooring_elements", "length_override_m")
    op.drop_column("mooring_elements", "height_m")

    # inline elements and clamp-ons each number from 0, so `position` is only
    # unique within a role
    op.drop_constraint(
        "uq_mooring_elements_mooring_id", "mooring_elements", type_="unique"
    )
    op.create_unique_constraint(
        "uq_mooring_elements_mooring_id",
        "mooring_elements",
        ["mooring_id", "role", "position"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_mooring_elements_mooring_id", "mooring_elements", type_="unique"
    )
    op.create_unique_constraint(
        "uq_mooring_elements_mooring_id", "mooring_elements", ["mooring_id", "position"]
    )

    op.add_column(
        "mooring_elements",
        sa.Column("height_m", sa.Double(), nullable=True),
    )
    op.add_column(
        "mooring_elements",
        sa.Column("length_override_m", sa.Double(), nullable=True),
    )

    op.drop_constraint(
        "fk_mooring_elements_component_id_mooring_components",
        "mooring_elements",
        type_="foreignkey",
    )
    op.alter_column("mooring_elements", "component_id", nullable=False)
    op.create_foreign_key(
        "fk_mooring_elements_component_id_mooring_components",
        "mooring_elements",
        "mooring_components",
        ["component_id"],
        ["id"],
        ondelete="RESTRICT",
    )

    op.drop_column("mooring_elements", "spec")
