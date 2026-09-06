"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-09-06

The seven v1 tables (docs/architecture.md §5). Hand-written to match
`mooring_api.db.models`; `alembic check` against an empty database should report
no differences. If you change the models before the first real release, delete
this file and regenerate with `alembic revision --autogenerate`.
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_NOW = sa.text("now()")


def _created_at() -> sa.Column:
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), server_default=_NOW, nullable=False
    )


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("display_name", sa.Text()),
        sa.Column("role", sa.Text(), server_default="user", nullable=False),
        sa.Column("status", sa.Text(), server_default="pending", nullable=False),
        sa.Column("email_verified_at", sa.DateTime(timezone=True)),
        _created_at(),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
    )
    # column has unique=True + index=True -> a single unique index (no separate constraint)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "user_tokens",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("purpose", sa.Text(), nullable=False),
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True)),
        _created_at(),
        sa.PrimaryKeyConstraint("id", name="pk_user_tokens"),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_user_tokens_user_id_users", ondelete="CASCADE"
        ),
    )
    op.create_index("ix_user_tokens_token_hash", "user_tokens", ["token_hash"])

    op.create_table(
        "mooring_components",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("slug", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("short_name", sa.Text()),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("is_clampon", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("buoyancy_kg", sa.Double(), nullable=False),
        sa.Column("length_m", sa.Double()),
        sa.Column("width_m", sa.Double()),
        sa.Column("diameter_m", sa.Double()),
        sa.Column("drag", sa.Double(), server_default=sa.text("1.3"), nullable=False),
        sa.Column("drag_tangential", sa.Double()),
        sa.Column("material", sa.Integer()),
        sa.Column("breaking_load_kg", sa.Double()),
        sa.Column("gimballed", sa.Boolean()),
        sa.Column("image_path", sa.Text()),
        sa.Column("owner_id", sa.BigInteger()),
        sa.Column("visibility", sa.Text(), server_default="shared", nullable=False),
        sa.Column("source", sa.Text()),
        sa.Column("review", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True)),
        _created_at(),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=_NOW, nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_mooring_components"),
        sa.UniqueConstraint("slug", name="uq_mooring_components_slug"),
        sa.ForeignKeyConstraint(
            ["owner_id"], ["users.id"], name="fk_mooring_components_owner_id_users"
        ),
    )
    op.create_index(
        "ix_mooring_components_shared",
        "mooring_components",
        ["kind"],
        postgresql_where=sa.text("owner_id IS NULL AND archived_at IS NULL"),
    )

    op.create_table(
        "moorings",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("owner_id", sa.BigInteger(), nullable=False),
        sa.Column("water_depth_m", sa.Double(), nullable=False),
        sa.Column("seabed_type", sa.Text()),
        sa.Column("is_template", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        _created_at(),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=_NOW, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_moorings"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], name="fk_moorings_owner_id_users"),
    )

    op.create_table(
        "mooring_elements",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("mooring_id", sa.BigInteger(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("component_id", sa.BigInteger(), nullable=False),
        sa.Column("role", sa.Text(), nullable=False),
        sa.Column("length_override_m", sa.Double()),
        sa.Column("height_m", sa.Double()),
        sa.Column("notes", sa.Text()),
        sa.PrimaryKeyConstraint("id", name="pk_mooring_elements"),
        sa.ForeignKeyConstraint(
            ["mooring_id"], ["moorings.id"],
            name="fk_mooring_elements_mooring_id_moorings", ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["component_id"], ["mooring_components.id"],
            name="fk_mooring_elements_component_id_mooring_components", ondelete="RESTRICT",
        ),
        sa.UniqueConstraint("mooring_id", "position", name="uq_mooring_elements_mooring_id"),
    )

    op.create_table(
        "current_profiles",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("mooring_id", sa.BigInteger(), nullable=False),
        sa.Column("name", sa.Text()),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("data", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        _created_at(),
        sa.PrimaryKeyConstraint("id", name="pk_current_profiles"),
        sa.ForeignKeyConstraint(
            ["mooring_id"], ["moorings.id"],
            name="fk_current_profiles_mooring_id_moorings", ondelete="CASCADE",
        ),
    )

    op.create_table(
        "mooring_analyses",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("mooring_id", sa.BigInteger()),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("schema_version", sa.Text(), nullable=False),
        sa.Column("submoor_version", sa.Text(), nullable=False),
        sa.Column("request_snapshot", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("response_snapshot", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("passed", sa.Boolean()),
        _created_at(),
        sa.PrimaryKeyConstraint("id", name="pk_mooring_analyses"),
        sa.ForeignKeyConstraint(
            ["mooring_id"], ["moorings.id"],
            name="fk_mooring_analyses_mooring_id_moorings", ondelete="SET NULL",
        ),
    )


def downgrade() -> None:
    op.drop_table("mooring_analyses")
    op.drop_table("current_profiles")
    op.drop_table("mooring_elements")
    op.drop_table("moorings")
    op.drop_index("ix_mooring_components_shared", table_name="mooring_components")
    op.drop_table("mooring_components")
    op.drop_index("ix_user_tokens_token_hash", table_name="user_tokens")
    op.drop_table("user_tokens")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
