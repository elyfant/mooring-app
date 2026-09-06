# mooring-api

FastAPI service for Mooring Designer. See [`../DEVELOPMENT.md`](../DEVELOPMENT.md)
to run it and [`../docs/architecture.md`](../docs/architecture.md) for the design.

```
src/mooring_api/
  main.py            app factory
  config.py          settings (env / .env)
  db/                engine, session, SQLAlchemy models (7 tables)
  auth/              JWT, password hashing, verification tokens, email, endpoints
  contract/v1/       the /v1/analyse wire format + the submoor anti-corruption adapter
  routers/           health, components, analyse, moorings
alembic/             migrations
tests/               smoke + contract tests
scripts/             seed_catalogue.py
```
