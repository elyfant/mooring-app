# mooring-web

Next.js 15 (App Router) frontend for Mooring Designer. MUI 6, TanStack Query,
dnd-kit, Biome. See [`../DEVELOPMENT.md`](../DEVELOPMENT.md) and
[`../docs/architecture.md`](../docs/architecture.md) §7.

## Run

```bash
cp .env.example .env
npm install
npm run gen:api      # src/lib/api/schema.d.ts from ../api/openapi.json
npm run dev          # http://localhost:3000  (proxies /v1 -> API on :8000)
```

The FastAPI service must be running (`cd ../api && .venv/bin/uvicorn
mooring_api.main:app --reload`) for the API-backed parts of the page to work.

## Typed API client

`src/lib/api/`:

- `schema.d.ts` — **generated** by `npm run gen:api` (`openapi-typescript`),
  committed so the project type-checks offline. Regenerate whenever the API
  contract changes; CI diffs it.
- `client.ts` — `openapi-fetch` client (`api.GET("/v1/...")`), same-origin,
  injects the bearer token from `localStorage`.
- `hooks.ts` — TanStack Query wrappers.

The chain is `web types ← api/openapi.json ← api Pydantic schemas`. To refresh
the schema: `(cd ../api && .venv/bin/python scripts/dump_openapi.py)` then
`npm run gen:api`.

## Status

Build phase 4 — scaffold + typed client. The landing page exercises the client
(`/v1/meta`, `/v1/components`). The mooring builder is phase 5.
