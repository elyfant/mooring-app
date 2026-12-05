"""Seed `mooring_components` from submoor's CSV catalogue.

Standalone for the skeleton; this becomes an Alembic data migration in build
phase 2 (architecture.md §5.7). Idempotent — upserts on `slug`.

    python scripts/seed_catalogue.py
"""

from __future__ import annotations

from submoor.catalogue import load_catalogue

from mooring_api.db import SessionLocal
from mooring_api.db.models import MooringComponent

# submoor's CatalogueEntry.kind uses "float"; our schema too. Clamp-on eligibility
# lives on the CSV row ("is_clampon").
_TRUE = {"true", "1", "yes"}


def _row_bool(entry, key: str) -> bool:
    return str(entry.raw.get(key, "")).strip().lower() in _TRUE


def main() -> None:
    cat = load_catalogue()
    inserted = updated = 0

    with SessionLocal() as db:
        for entry in cat:
            existing = (
                db.query(MooringComponent).filter(MooringComponent.slug == entry.id).one_or_none()
            )
            fields = dict(
                slug=entry.id,
                name=entry.name,
                short_name=entry.short_name or None,
                long_name=entry.long_name or None,
                kind=entry.kind,
                is_clampon=_row_bool(entry, "is_clampon"),
                buoyancy_kg=entry.buoyancy_kg,
                length_m=float(entry.raw["length_m"]) if entry.raw.get("length_m") else None,
                width_m=entry.width_m or None,
                diameter_m=entry.diameter_m or None,
                drag=entry.drag,
                drag_tangential=(
                    float(entry.raw["drag_tangential"])
                    if entry.raw.get("drag_tangential")
                    else None
                ),
                material=entry.material,
                breaking_load_kg=entry.breaking_load_kg,
                gimballed=_row_bool(entry, "gimballed"),
                owner_id=None,
                visibility="shared",
                source=entry.source,
                review=_row_bool(entry, "review"),
            )
            if existing is None:
                db.add(MooringComponent(**fields))
                inserted += 1
            else:
                for k, v in fields.items():
                    setattr(existing, k, v)
                updated += 1
        db.commit()

    print(f"catalogue seeded: {inserted} inserted, {updated} updated")


if __name__ == "__main__":
    main()
