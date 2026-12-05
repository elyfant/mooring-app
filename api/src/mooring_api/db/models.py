"""SQLAlchemy models — the seven v1 tables.

Mirrors docs/architecture.md §5. Keep this file and that section in sync.

Conventions:
- `email` is stored already lower-cased by the auth layer; a plain unique index
  is enough (no `citext` extension needed).
- money-free floats are `double precision` (`Double`).
- whole-document JSON is `JSONB`.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Double,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    email: Mapped[str] = mapped_column(Text, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text)
    display_name: Mapped[str | None] = mapped_column(Text)
    role: Mapped[str] = mapped_column(Text, default="user", server_default="user")
    # 'pending' | 'active' | 'disabled'
    status: Mapped[str] = mapped_column(Text, default="pending", server_default="pending")
    email_verified_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    tokens: Mapped[list[UserToken]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class UserToken(Base):
    """Single-use email-verification and password-reset tokens.

    Only the SHA-256 hash of the token is stored; the raw value lives only in
    the email that was sent.
    """

    __tablename__ = "user_tokens"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE")
    )
    purpose: Mapped[str] = mapped_column(Text)  # 'email_verify' | 'password_reset'
    token_hash: Mapped[str] = mapped_column(Text, index=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))
    consumed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    user: Mapped[User] = relationship(back_populates="tokens")


class MooringComponent(Base):
    """The catalogue. `owner_id IS NULL` -> shared/standard; set -> private."""

    __tablename__ = "mooring_components"
    __table_args__ = (
        # the common "list the standard catalogue" query
        Index(
            "ix_mooring_components_shared",
            "kind",
            postgresql_where=text("owner_id IS NULL AND archived_at IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(Text, unique=True)  # namespaced, e.g. 'niwa:3'
    name: Mapped[str] = mapped_column(Text)  # NOT unique — source data reuses names
    short_name: Mapped[str | None] = mapped_column(Text)  # schematic/table labels
    long_name: Mapped[str | None] = mapped_column(Text)  # fuller description, not yet surfaced
    kind: Mapped[str] = mapped_column(Text)
    is_clampon: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))

    buoyancy_kg: Mapped[float] = mapped_column(Double)  # net, +up; per-METRE for kind='line'
    length_m: Mapped[float | None] = mapped_column(Double)
    width_m: Mapped[float | None] = mapped_column(Double)
    diameter_m: Mapped[float | None] = mapped_column(Double)
    drag: Mapped[float] = mapped_column(Double, default=1.3, server_default=text("1.3"))
    drag_tangential: Mapped[float | None] = mapped_column(Double)
    material: Mapped[int | None] = mapped_column(Integer)  # submoor material index; null = rigid
    breaking_load_kg: Mapped[float | None] = mapped_column(Double)
    gimballed: Mapped[bool | None] = mapped_column(Boolean)

    image_path: Mapped[str | None] = mapped_column(Text)
    owner_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    visibility: Mapped[str] = mapped_column(Text, default="shared", server_default="shared")
    source: Mapped[str | None] = mapped_column(Text)
    review: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    archived_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Mooring(Base):
    """A saved design — the shell. Elements and current profile hang off it."""

    __tablename__ = "moorings"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    owner_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    water_depth_m: Mapped[float] = mapped_column(Double)
    seabed_type: Mapped[str | None] = mapped_column(Text)
    is_template: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    elements: Mapped[list[MooringElement]] = relationship(
        back_populates="mooring", cascade="all, delete-orphan", order_by="MooringElement.position"
    )
    current_profiles: Mapped[list[CurrentProfile]] = relationship(
        back_populates="mooring", cascade="all, delete-orphan"
    )


class MooringElement(Base):
    """One component placed in a design.

    `spec` is the fully-resolved element as the builder produced it (name, kind,
    buoyancy, deployed length, drag, ..., plus `height_m` for a clamp-on) — so a
    design round-trips exactly, including elements the user typed in that are not
    in the catalogue. `component_id` is provenance only ("this came from
    `niwa:120`"): nullable, and never rewrites `spec`.
    """

    __tablename__ = "mooring_elements"
    __table_args__ = (UniqueConstraint("mooring_id", "role", "position"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    mooring_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("moorings.id", ondelete="CASCADE")
    )
    position: Mapped[int] = mapped_column(Integer)  # order within its role
    role: Mapped[str] = mapped_column(Text)  # 'inline' | 'clampon'
    component_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("mooring_components.id", ondelete="SET NULL")
    )
    spec: Mapped[dict] = mapped_column(JSONB)
    notes: Mapped[str | None] = mapped_column(Text)

    mooring: Mapped[Mooring] = relationship(back_populates="elements")


class CurrentProfile(Base):
    """A current profile, consumed whole by the solver — stored as one JSONB doc.

    data = { "z_m": [...], "series": [{ "t": <iso|null>, "u": .., "v": .., "w": .. }, ...] }
    """

    __tablename__ = "current_profiles"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    mooring_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("moorings.id", ondelete="CASCADE")
    )
    name: Mapped[str | None] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(Text)  # 'static' | 'timeseries'
    data: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    mooring: Mapped[Mooring] = relationship(back_populates="current_profiles")


class MooringAnalysis(Base):
    """Immutable snapshot of one analysis, written at save time.

    Records exactly what was sent to and returned from the solver, plus the
    versions that produced it, so a later catalogue edit never changes an old
    report. See docs/architecture.md §5.6.
    """

    __tablename__ = "mooring_analyses"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    mooring_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("moorings.id", ondelete="SET NULL")
    )
    kind: Mapped[str] = mapped_column(Text)  # 'static' | 'timeseries'
    schema_version: Mapped[str] = mapped_column(Text)  # API contract version
    submoor_version: Mapped[str] = mapped_column(Text)
    request_snapshot: Mapped[dict] = mapped_column(JSONB)
    response_snapshot: Mapped[dict] = mapped_column(JSONB)
    passed: Mapped[bool | None] = mapped_column(Boolean)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
