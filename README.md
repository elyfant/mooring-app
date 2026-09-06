# Mooring Designer

Web application for designing and running **quasi-static analysis of single-point
oceanographic moorings**. Researchers pick components from a shared catalogue,
order them with drag-and-drop, set the environment (water depth, seabed type,
current profile), run an analysis, iterate, and save the design.

The numerical engine is [`submoor`](https://github.com/OWNER/submoor) — a
validated open-source port of Richard Dewey's *Mooring Design & Dynamics*.

| Directory | What |
|---|---|
| `api/` | FastAPI service — catalogue + designs + `POST /v1/analyse`. SQLAlchemy 2.0 + Alembic. |
| `web/` | Next.js frontend. **Not yet scaffolded** (build phase 4+). |
| `docs/architecture.md` | The design: stack rationale, the `submoor` contract, DB schema, auth model. **Read this first.** |

## Status

Pre-implementation. The `api/` **skeleton** is in place — it boots, migrations
build the schema, `/healthz` and the auth register/verify/login flow work, and
`GET /v1/components` lists the catalogue. Everything else returns `501` with a
pointer to the relevant architecture section and build phase.

See [`DEVELOPMENT.md`](DEVELOPMENT.md) to run it locally.

## Licence

TBD — intended open source. University of Bergen, Ocean Glider Facility.
