# Mooring Designer — Architecture

> **Status:** design / pre-implementation. Working title "Mooring Designer"; repo
> name TBD (`mooring-app` used below). This document lives in the
> `mooring-design/` planning workspace for now — move it to
> `mooring-app/docs/architecture.md` once that repo is scaffolded.
>
> **Last updated:** 2026-09-06

---

## 1. Purpose

A web application for oceanographic researchers to **design and run quasi-static
analysis of single-point surface moorings** (initially sub-surface; surface and
catenary moorings come later).

The user:

1. Builds a mooring by selecting in-line and clamp-on components from a shared
   database, ordering them with drag-and-drop, and seeing each component
   rendered as an image in list order.
2. Sets water depth, seabed type, and an optional multi-depth current profile.
3. Runs a quasi-static analysis (HTTP call to the Python solver service).
4. Reviews results, warnings and errors across several tabs; the schematic
   updates to the solved shape.
5. Iterates: refine → re-analyse (results overwrite the previous) → repeat.
6. Saves the mooring design to the database (login required).

The numerical engine is [`submoor`](https://github.com/OWNER/submoor) — an
existing, validated, open-source Python package (a port of Richard Dewey's
*Mooring Design & Dynamics* `moordyn.m`). It is developed independently and may
be optimised by the community over time; the app must not break when it changes.

### Goals

- Open and usable by anyone: browse the full shared component catalogue, build a
  mooring, run analysis — **no login required**.
- **Self-service registration** (with email verification) unlocks **saving
  designs** and **managing private components**.
- Local-first development. Production is a set of Docker containers on the same
  VM as OGDB, but with its **own** Postgres instance — no schema coupling to
  OGDB.
- A **stable, versioned contract** between the app and `submoor`, so the solver
  can evolve in the open without breaking production.
- Everything on GitHub, structured for the glider community to read and
  contribute to.

### Non-goals (for now)

- Surface-float and catenary moorings (planned, not in scope for v1).
- Full mooring-dynamics simulation (inertia, added mass, wave forcing,
  strumming) — `submoor` is quasi-static by design.
- Projects / cruises that a mooring design is attached to — deferred; the schema
  leaves room for it.
- Real-time collaboration on a design.

---

## 2. System context

```mermaid
flowchart LR
    subgraph browser["User's browser"]
        web["web/ — Next.js 15\nmooring builder UI"]
    end
    subgraph vm["NREC VM (own docker compose project)"]
        caddy["Caddy\nTLS + reverse proxy"]
        api["api/ — FastAPI\ncatalogue + designs + /analyse\nSQLAlchemy 2.0 + Alembic"]
        db[("PostgreSQL 17\nown container + volume")]
        submoor["submoor\n(pinned dependency of api/)"]
        caddy --> web
        caddy --> api
        web -.->|"typed HTTP client\n(generated from OpenAPI)"| api
        api --> db
        api -->|"in-process import\n(behind an adapter)"| submoor
    end
    web --- caddy
```

Three tiers, mirroring the topology of `OGDB-portal` (frontend / API / Postgres
/ Caddy) with **one deliberate difference: the API tier is FastAPI, not
NestJS**, because the domain model and the solver are both Python.

---

## 3. Technology choices

| Layer | Choice | Why |
|---|---|---|
| Frontend framework | **Next.js 15** (App Router), React 18 | Same as `OGDB-portal`; SSR, routing, build tooling for free. |
| UI components | **MUI 6** + Emotion | Consistent with `OGDB-portal`; mature, accessible. |
| Drag & drop | **dnd-kit** | Maintained, accessible (keyboard support matters for a design tool), sortable-list preset fits the "reorder elements, images follow" interaction. *Not* `react-beautiful-dnd` (deprecated). |
| Client server-state | **TanStack Query** | The build→analyse→edit loop is mutation- and cache-heavy; cache the analysis response keyed on `hash(request)` so an unchanged re-run is instant. |
| Lint / format | **Biome** | Consistent with `OGDB-portal`. |
| API framework | **FastAPI** + Uvicorn | Domain model and solver are Python; Pydantic v2 for request/response validation and OpenAPI generation. |
| ORM / migrations | **SQLAlchemy 2.0** (typed `Mapped[]`) + **Alembic** | Industry-standard Python DB layer; Alembic is already used in `~/projects/OGDB`. |
| DB | **PostgreSQL 17** (plain `postgres:17` image) | No PostGIS needed unless moorings are ever geo-located. Own container + named volume. |
| Auth | **JWT** (`pyjwt`) + `passlib[bcrypt]`; self-service registration with email verification | Same core model as `OGDB-portal`'s gateway; verification/reset tokens in `user_tokens` (§5.1a, §6). |
| Rate limiting | **`slowapi`** + **Redis** | Per-route IP/user limits on auth and `/analyse` (§6.3); Redis also earmarked for a future solver job queue. |
| Email | **`aiosmtplib`** (or `fastapi-mail`) via UiB SMTP relay; **MailHog** for local dev | Verification + password-reset mail. |
| Solver | **`submoor`**, pinned to an exact version | See §4. |
| Frontend types | **`openapi-typescript`** + `openapi-fetch` | Fully typed client generated from FastAPI's OpenAPI schema — no hand-written DTOs. |
| API tests | **pytest** + **httpx** | Including golden-file contract tests (§4.4). |
| Reverse proxy / TLS | **Caddy** | Same as `OGDB-portal`. |
| Deployment | **Docker Compose** | Own project: `db`, `redis`, `api`, `web`, `caddy` (+ `mailhog` in dev). |

### Repo layout

`submoor` stays its own installable package (standalone value: validation
harness, CLI examples, potential PyPI). New repo:

```
mooring-app/
  api/
    pyproject.toml          # deps: submoor==X.Y.Z (exact), fastapi, sqlalchemy, alembic, ...
    alembic/
      versions/
    src/mooring_api/
      main.py
      db/                   # engine, session, models
      auth/                 # jwt, password hashing, current-user dependency,
                            #   email verification + reset tokens, mailer
      contract/
        v1/
          schemas.py        # Pydantic request/response models — THE contract
          adapter.py        # submoor dataclasses  <->  v1 schemas
          errors.py         # submoor failures  ->  Diagnostic{code, severity, message}
      routers/
        analyse.py          # POST /v1/analyse   (anonymous OK, rate-limited)
        components.py        # GET /v1/components ; POST /v1/components (auth)
        moorings.py          # CRUD /v1/moorings  (auth)
        auth.py              # register, verify, login, resend, forgot, reset
    tests/
      contract/
        golden/             # request JSON -> expected response JSON
        test_v1_contract.py
        test_no_unmapped_fields.py
    scripts/
      seed_catalogue.py     # -> Alembic data migration later
      dump_openapi.py       # -> api/openapi.json (committed; the type-chain middle link)
    openapi.json            # generated; `web/` and CI read it
  web/
    package.json            # single JS package — no workspaces needed
    next.config.mjs         # proxies /v1 + /healthz to the API in dev (matches Caddy in prod)
    scripts/gen-api.mjs     # openapi.json -> src/lib/api/schema.d.ts
    src/
      app/                  # App Router pages (layout, providers, page)
      theme/                # MUI theme + AppRouter cache registry
      components/
      lib/
        api/
          schema.d.ts       # GENERATED (openapi-typescript); committed
          client.ts         # openapi-fetch client + bearer-token middleware
          hooks.ts          # TanStack Query wrappers
  docker-compose.yml
  Dockerfile.api
  Dockerfile.web
  Caddyfile
  DEVELOPMENT.md
  DEPLOYMENT.md
  docs/
    architecture.md         # this file
```

`web/` is the only JS package, so npm workspaces (which `OGDB-portal` uses for
three packages) aren't needed here — a single `web/package.json` is simpler.
Python and JS live as sibling directories, each with its own toolchain.

---

## 4. The `submoor` contract (Option A — owned by `api/`)

`submoor` is developed independently and will change: field renames, new
`SolveResult` fields, new physics, changed signatures. The app must be insulated
from that churn and must pull in solver updates only through a deliberate,
tested process.

**Decision: the contract is defined and owned by `api/` (an anti-corruption
layer).** `submoor` stays a pure solver library with no knowledge of the web
app — no Pydantic dependency, no JSON contract to maintain. `api/` defines its
own versioned Pydantic schemas and a hand-written adapter that maps between
`submoor`'s dataclasses and those schemas.

Rationale:

- Keeps `submoor` a clean numerical library — the right thing for an
  open-source physics package.
- All web-facing concerns (schema versioning, error taxonomy, JSON shape,
  OpenAPI) live in the app repo where they belong.
- With development being small-scale and mostly single-maintainer, the
  coordination benefit of a shared `submoor`-owned contract (Option B) has no
  payoff.
- Migrating A → B later (lift `api/contract/v1/schemas.py` into a
  `submoor.contract` module) is straightforward if a community forms around a
  shared format.

### 4.1 Contract module structure  *(implemented — build phase 3)*

```
api/src/mooring_api/contract/v1/
  schemas.py   # AnalyseRequest, AnalyseResponse, ElementResult, Diagnostic, ...
  adapter.py   # analyse(req) -> AnalyseResponse   (the entry point)
               #   request_to_submoor(req) -> (MooringModel, [FlowProfile])
               #   _build_response / _evaluate_criteria / _structural_diagnostics / ...
               #   MAPPED_FIELDS / EXPLICITLY_IGNORED  (the SolveResult tripwire)
  errors.py    # Diagnostic + the DiagnosticCode taxonomy
```

The `/v1/analyse` route handler is thin — all the mapping and all the
error handling live in `adapter.analyse`, which **always returns an
`AnalyseResponse` (HTTP 200)**; a failed analysis (over-length mooring,
non-convergence) comes back with `errors[]` populated and `converged=False`:

```python
@router.post("/v1/analyse", response_model=AnalyseResponse)
@limiter.limit("30/minute")
def analyse(request: Request, body: AnalyseRequest) -> AnalyseResponse:
    return adapter.analyse(body)   # only a genuine adapter bug escapes -> 500
```

Inside `adapter.analyse`: build the `MooringModel` + one `FlowProfile` per
current profile → `solve_static` once per profile (catching `SolverError` →
error response) → assemble the response from a *representative* solve (the
profile with the highest anchor tension) for the geometry/detail blocks, plus
an envelope over all profiles for `criteria_checks` and `warnings`.

The Hamilton criteria (`blowdown`, `instrument_tilt`, `line_tension`,
`anchor_holding`) are re-checked in `adapter._evaluate_criteria` rather than by
calling `submoor.analysis.dynamic_run` — that lets us keep each `SolveResult`
(needed for geometry) and solve N times, not 2N. The **threshold values** still
come from `submoor.constants.DesignCriteria` (overridable per request via
`criteria`). If `submoor` later exposes an `evaluate(results, criteria)` that
doesn't re-solve, move to it.

**The adapter is the entire value of Option A.** It must stay as real
indirection — do *not* collapse it into "Pydantic models that mirror the
dataclasses 1:1". When `submoor` renames a field, the fix is in
`adapter.py`; the contract (and therefore the frontend) is untouched.

### 4.2 Request schema (`AnalyseRequest`)

Derived from `submoor.model.MooringModel` / `Element` / `ClampOn` /
`FlowProfile`, but a deliberately chosen wire format — not a mirror.

```
AnalyseRequest
  schema_version : "1"
  mooring
    name           : str
    water_depth_m  : float
    seabed_type    : enum(mud | sand | gravel | rock | unknown)
    elements[]        # ordered, index 0 = top, last = anchor
      component_ref  : str | null      # catalogue slug, informational
      name           : str
      kind           : enum(float | line | fastener | instrument | release | anchor | misc)
      buoyancy_kg    : float           # net, +up; per-metre when kind = line
      length_m       : float           # deployed length for a line; own height otherwise
      width_m        : float
      diameter_m     : float
      drag           : float
      material       : int | null      # submoor material index
      breaking_load_kg : float | null
    clampons[]
      ... same fields ...
      height_m       : float           # height above the sea bed where it clamps
  flow
    kind : enum(static | timeseries)
    profiles[]                         # 1 for static, N for timeseries
      t          : datetime | null
      points[]   : { z_m, u_ms, v_ms, w_ms }
    water_density_kgm3 : float | null
  criteria : { ... } | null            # thresholds; omitted -> submoor defaults
```

FastAPI/Pydantic rejects malformed input with **HTTP 422** and field-level
messages before the solver ever runs.

### 4.3 Response schema (`AnalyseResponse`)

Derived from `submoor.model.SolveResult` / `ElementState` / `AnchorSummary` and
`submoor.analysis` reports. Each results tab in the UI maps to one section.

```
AnalyseResponse
  schema_version   : "1"
  submoor_version  : str               # e.g. "0.4.1" — echoed from the pinned package
  kind             : enum(static | timeseries)
  converged        : bool
  iterations       : int

  summary                              # -> "Summary" tab
    mooring_length_m        : float
    water_depth_m           : float
    net_buoyancy_kg         : float
    top_float_height_m      : float
    top_float_height_neutral_m : float
    top_float_blowdown_m    : float

  anchor                               # -> "Summary" tab
    total_tension_kg        : float
    vertical_load_kg        : float
    horizontal_load_kg      : float
    weight_on_bottom_kg     : float
    safe_wet_mass_kg        : float
    safe_dry_steel_mass_kg  : float
    safe_dry_concrete_mass_kg : float

  elements[]                           # -> "Elements" tab + drives the schematic
    index                : int
    name                 : str
    height_mid_m         : float
    height_neutral_m     : float
    blowdown_m           : float
    excursion_m          : float
    tilt_deg             : float
    tilt_top_deg         : float
    tilt_bottom_deg      : float
    tension_top_kg       : float
    tension_bottom_kg    : float

  clampons[]
    index                : int
    name                 : str
    height_m             : float
    height_neutral_m     : float
    blowdown_m           : float
    excursion_m          : float
    tilt_deg             : float
    host_element_index   : int

  criteria_checks[]                    # -> "Criteria" tab
    code       : str                   # e.g. "excursion", "instrument_tilt", "anchor_holding"
    label      : str
    value      : float
    threshold  : float
    unit       : str
    passed     : bool

  warnings[] : Diagnostic[]            # -> "Warnings" tab
  errors[]   : Diagnostic[]            # -> "Errors" tab

  geometry : { node_x[], node_y[], node_z[], node_tension_kg[], node_psi_deg[],
               node_element_index[] } | null   # raw node arrays for the schematic
```

```
Diagnostic
  code           : str        # stable identifier, see taxonomy below
  severity       : enum(error | warning | info)
  message        : str        # human-readable, may include numbers
  element_index  : int | null
```

**Error / warning taxonomy** (part of the v1 contract — new codes are always
additive and never a breaking change):

| code | severity | meaning |
|---|---|---|
| `NOT_CONVERGED` | error | Relaxation solver did not converge; results unreliable. |
| `MOORING_OVER_LENGTH` | error | Mooring is longer than the water depth. |
| `NO_TOP_FLOAT` | error | Top element has no positive buoyancy. |
| `BUOYANCY_BELOW_ZERO` | error | Cumulative buoyancy from the top goes negative at some level (won't surface on release). |
| `ANCHOR_TOO_LIGHT` | error | Weight on bottom is non-negative — anchor lifts. |
| `ANCHOR_MARGIN_LOW` | warning | Anchor holding margin is thin. |
| `EXCURSION_EXCEEDS_CRITERION` | warning | Horizontal excursion > criterion (default 10% of length). |
| `TILT_EXCEEDS_CRITERION` | warning | Instrument tilt > criterion (default 27°). |
| `TENSION_EXCEEDS_CRITERION` | warning | Line tension > criterion (default 50% breaking load; 33% Kevlar). |
| `SOLVER_SLOW_CONVERGENCE` | warning | Converged, but slowly — check strong-shear inputs. |

Frontend renders a known code with a friendly label; an unknown code renders
generically (`"<CODE>: <message>"`). Adding a code never breaks the app.

**HTTP status discipline:**

- `200` — analysis ran. A *failed* analysis (non-convergence, over-length,
  anchor too light) is still `200` with `errors[]` populated and
  `converged: false`. The frontend shows the Errors tab.
- `422` — malformed request (Pydantic validation).
- `500` — the **service** broke (bug in the adapter, unexpected exception). This
  should be rare and is always a defect to fix.
- `429` — rate limit (see §6).

### 4.4 Version pinning and the upgrade ritual

```toml
# api/pyproject.toml
dependencies = ["submoor==0.4.1"]   # EXACT, never >=
```

The community can release `submoor` 1.0 and production does not move until a
deliberate PR:

1. Bump the pin (`submoor==0.5.0`) — locally `pip install -e ../submoor` during
   development.
2. `pytest api/tests/contract` runs:
   - **Golden-file tests** — known request JSON through `/v1/analyse`, response
     asserted against a checked-in expected JSON (shape *and* values within
     tolerance). `submoor` already validates its numerics against Dewey (1999);
     these golden files pin the *API response*.
   - **`test_no_unmapped_fields`** — guard that every field on
     `submoor.model.SolveResult` / `ElementState` / `AnchorSummary` is either
     mapped by the adapter or on an explicit ignore list:

     ```python
     def test_every_solveresult_field_is_handled():
         handled = MAPPED_FIELDS | EXPLICITLY_IGNORED
         actual = {f.name for f in dataclasses.fields(SolveResult)}
         assert actual <= handled, f"unmapped: {actual - handled}"
     ```

3. If a field moved, the adapter fails to import or a mapping test goes red —
   **in `api/` CI, never in the browser.** Fix `adapter.py`.
4. If a *value* changed (a physics fix shifting anchor tension 8%), golden-file
   tests flag it. Review, then deliberately re-bless the goldens.
5. Regenerate the frontend client (`openapi-typescript`); `tsc` catches any UI
   code depending on something the schema changed.
6. Rebuild the `api` image, deploy.

One pinned chain: **`web` types ← `api` OpenAPI ← `api` Pydantic schemas**.
`submoor` is out of that chain entirely — it's an implementation detail behind
the adapter. The tripwire for a surprising `submoor` change *is* the adapter
plus its tests.

`submoor`'s own `CONTRIBUTING.md` should note: changing a public signature or a
`SolveResult`/`ElementState` field requires a minor/major version bump and a
CHANGELOG entry. The app repo's contract tests can be pointed at a `submoor`
branch to check a PR before merge.

### 4.5 API versioning

All endpoints are under `/v1`. The response carries `schema_version`. A future
breaking change to the response format is added as `/v2` while `/v1` keeps
working; the frontend's generated types are pinned to one version at a time.

---

## 5. Data model

PostgreSQL, SQLAlchemy 2.0 models, Alembic migrations. Seven tables for v1.

### 5.1 `users`

```
id                 bigserial PK
email              citext unique not null
password_hash      text not null            -- bcrypt via passlib
display_name       text
role               text not null default 'user'   -- 'user' | 'admin'
status             text not null default 'pending' -- 'pending' | 'active' | 'disabled'
email_verified_at  timestamptz              -- null until the verification link is used
created_at         timestamptz not null default now()
```

- `status = 'pending'` until email is verified. A pending account can log in
  (so the UI can show "check your email / resend"), but every write endpoint
  (`POST /v1/moorings`, `POST /v1/components`) requires `status = 'active'` →
  `403 EMAIL_NOT_VERIFIED` otherwise. Anonymous-equivalent browsing/analysis
  still works.
- `status = 'disabled'` is a manual admin kill-switch for abuse.

### 5.1a `user_tokens` — email verification & password reset

```
id           bigserial PK
user_id      bigint not null references users(id) on delete cascade
purpose      text not null            -- 'email_verify' | 'password_reset'
token_hash   text not null            -- sha256 of the random token; raw token only goes in the email
expires_at   timestamptz not null     -- verify: 24 h ; reset: 1 h
consumed_at  timestamptz              -- single-use
created_at   timestamptz not null default now()
```

A DB table (not a stateless signed token) so links are single-use, revocable,
and auditable. Only the SHA-256 hash is stored; the raw token lives only in the
email. On use: look up by hash, check `expires_at` / `consumed_at`, set
`consumed_at`. A cron (or a startup sweep) deletes rows past `expires_at + 7d`.

### 5.2 `mooring_components` — the catalogue

```
id                bigserial PK
slug              text unique not null     -- namespaced by data source: 'niwa:3', 'rbr:brevio3-plastic'
name              text not null            -- NOT unique (source data reuses names for variants)
short_name        text
kind              text not null            -- float | line | fastener | instrument | release | anchor | misc
is_clampon        boolean not null default false
buoyancy_kg       double precision not null   -- net, +up; per-METRE when kind = 'line'
length_m          double precision
width_m           double precision
diameter_m        double precision
drag              double precision not null default 1.3
drag_tangential   double precision
material          integer                  -- submoor material index (stretch model); null = rigid
breaking_load_kg  double precision
gimballed         boolean
image_path        text                     -- served static asset; purely presentational
owner_id          bigint references users(id)     -- NULL = shared/standard; set = private
visibility        text not null default 'shared'  -- 'shared' | 'private'
source            text                     -- provenance string from import
review            boolean not null default false  -- flagged-ambiguous import rows
archived_at       timestamptz              -- soft delete
created_at        timestamptz not null default now()
updated_at        timestamptz not null default now()
```

- `owner_id IS NULL` → standard component, visible to everyone. Non-null →
  private to that user. One column, not two tables — same shape, one dropdown
  lists both. Partial index `WHERE owner_id IS NULL AND archived_at IS NULL`
  keeps the common "list standard components" query fast.
- **Soft delete** (`archived_at`): archived components disappear from the picker
  but existing `mooring_elements` FKs still resolve. FK uses `ON DELETE
  RESTRICT` as a backstop.

### 5.3 `moorings` — a saved design (the shell)

```
id              bigserial PK
name            text not null
description     text
owner_id        bigint not null references users(id)
water_depth_m   double precision not null
seabed_type     text                     -- mud | sand | gravel | rock | unknown
is_template     boolean not null default false
created_at      timestamptz not null default now()
updated_at      timestamptz not null default now()
```

### 5.4 `mooring_elements` — ordered components in a design

```
id                 bigserial PK
mooring_id          bigint not null references moorings(id) on delete cascade
position           integer not null                 -- 0 = top float ... last = anchor (document the convention)
component_id       bigint not null references mooring_components(id) on delete restrict
role               text not null                    -- 'inline' | 'clampon'
length_override_m  double precision                 -- deployed length for lines
height_m           double precision                 -- height above bed, for clampons
notes              text
unique (mooring_id, position)
```

**Key decision: reference components by FK, never denormalise catalogue values
into the design.** A design says "80 m of `niwa:120` wire here"; the wire's
diameter/drag/buoyancy stay in `mooring_components`. Editing the catalogue entry
fixes every design that uses it. The only per-instance data is what genuinely
varies per deployment: cut length, clamp-on height.

### 5.5 `current_profiles`

```
id           bigserial PK
mooring_id   bigint not null references moorings(id) on delete cascade
name         text
kind         text not null            -- 'static' | 'timeseries'
data         jsonb not null           -- { z_m: [...], series: [{ t, u, v, w }, ...] }
created_at   timestamptz not null default now()
```

A profile is always consumed *whole* (fed to the solver as a block), never
queried per-point, and a timeseries profile can be thousands of points — so
`jsonb`, not a `current_profile_points` table. Revisit only if SQL-level
per-point analysis is ever needed (unlikely).

### 5.6 `mooring_analyses` — immutable analysis snapshots

```
id                bigserial PK
mooring_id         bigint references moorings(id) on delete set null  -- provenance only
kind              text not null            -- 'static' | 'timeseries'
schema_version    text not null            -- API contract version, e.g. '1'
submoor_version   text not null            -- package version that produced this
request_snapshot  jsonb not null           -- exactly the AnalyseRequest sent to the solver
response_snapshot jsonb not null           -- exactly the AnalyseResponse returned
passed            boolean
created_at        timestamptz not null default now()
```

**Written at save time, not per "Run".** During a design session, analysis
results are client state only (§7). When the user saves the mooring, the app
persists the design *and* snapshots the current analysis here. Rows accumulate
as a history across save events.

**Why a snapshot, not FK-derived:** an analysis is a record of "what the numbers
were on this date, with this design, this current profile, and this solver
version." If someone later fixes a catalogue drag coefficient, last month's
report must not silently change. `request_snapshot` is plain floats (no
catalogue lookups) so it is also replayable. `jsonb` is correct here — nested,
schema-evolving, queried as whole documents, append-only.

### 5.7 Seeding from CSV

An Alembic data migration seeds `mooring_components` from
`submoor/data/catalogue/*.csv` using the existing `submoor.load_catalogue()`
(ids already namespaced `niwa:*`). The CSV stays in the `submoor` repo as
**seed / offline / test data only** — Postgres is canonical. `submoor` gains a
`load_catalogue_from_db(session)` returning the same `Catalogue` /
`CatalogueEntry` interface, so nothing downstream cares which backend is live.

### 5.8 Deferred

`projects` / `cruises` that a mooring is attached to. When added: a `project_id`
nullable FK on `moorings`, plus a `projects` table. Nothing in the v1 schema
blocks it.

---

## 6. Auth & multi-user model

| Action | Anonymous | Authenticated |
|---|---|---|
| Browse shared components | ✅ | ✅ |
| Build a mooring, set environment | ✅ | ✅ |
| `POST /v1/analyse` | ✅ | ✅ |
| See / use own private components | ❌ | ✅ |
| Register (self-service) | ✅ | — |
| Log in | ✅ | ✅ |
| `POST /v1/components` (add private component) | ❌ 401 | ✅ (verified only) |
| Save / update / list own designs | ❌ 401 | ✅ (verified only) |

- `GET /v1/components` returns `visibility = 'shared'` for everyone; adds the
  caller's own `owner_id` rows when a valid JWT is present.
- `POST /v1/moorings`, `POST /v1/components` require auth → `401` otherwise (the
  frontend turns this into a "log in to save" prompt), and require
  `status = 'active'` → `403 EMAIL_NOT_VERIFIED` for a pending account. Builder
  state is preserved across the login round-trip (stashed in `sessionStorage`).
- `POST /v1/analyse` is **unauthenticated and stateless** (no DB write). As a
  public compute endpoint it needs a request-size limit (max elements, max
  profile points) enforced by Pydantic, a solver timeout (return
  `NOT_CONVERGED` rather than hanging), and rate limiting (below).
- JWT + `passlib[bcrypt]`, same model as `OGDB-portal`'s gateway. Cookie
  `Secure` flag off only for local plain-HTTP dev, on behind Caddy.

### 6.1 Self-service registration + email verification

**Decision: self-service registration, with mandatory email verification and
rate limiting.**

Flow:

1. `POST /v1/auth/register { email, password, display_name }` — Pydantic checks
   email format and a password policy (min length, not breached-common). Creates
   a `users` row with `status = 'pending'`, hashes the password, issues an
   `email_verify` token, sends the verification email. Returns `202` with no
   token — **registration does not log you in**. Always returns `202` even if
   the email already exists (don't leak account existence); the email sent in
   that case says "you already have an account".
2. User clicks the link → `GET /v1/auth/verify?token=…` (or a `web/` page that
   POSTs it) → token looked up by hash, checked, consumed; `users.status` →
   `'active'`, `email_verified_at` set. Frontend then prompts login.
3. `POST /v1/auth/login` → `{ token }` (JWT, ~7 day expiry). A `pending` account
   can log in but sees a persistent "verify your email" banner with a resend
   button; write endpoints stay `403` until verified.
4. `POST /v1/auth/resend-verification { email }` — new token, invalidates the
   previous unconsumed one. Always `202`.

**Password reset** (comes free with the same machinery, build it in Phase 7):
`POST /v1/auth/forgot { email }` → `password_reset` token (1 h) → email link →
`POST /v1/auth/reset { token, new_password }` → consume token, update hash,
invalidate existing sessions if sessions become server-tracked later.

### 6.2 Email delivery

- **SMTP relay**, configured by env (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `MAIL_FROM`). UiB has an institutional relay — confirm the
  from-address / SPF story with IT before go-live. Library: `aiosmtplib`
  directly, or `fastapi-mail` for templating convenience.
- Sent **synchronously in the request** is acceptable at this scale (a handful
  of registrations a day). If it ever gets slow or flaky, move to a background
  task / queue — the token is already persisted, so a retry is trivial.
- **Local dev**: run [MailHog](https://github.com/mailhog/MailHog) (or
  `aiosmtpd`) as a compose service; every email lands in a local web inbox, no
  real mail sent.

### 6.3 Rate limiting

`slowapi` (Starlette-native, decorator-based) backed by **Redis** (add a
`redis` compose service — also reusable later for a solver job queue). Limits
keyed on client IP (via Caddy's `X-Forwarded-For`), applied per-route:

| Endpoint | Limit (starting point) |
|---|---|
| `POST /v1/auth/register` | 5 / hour / IP |
| `POST /v1/auth/login` | 10 / 15 min / IP, plus a per-account lock after N failures |
| `POST /v1/auth/resend-verification`, `/forgot` | 3 / hour / IP |
| `POST /v1/analyse` | 30 / min / IP (compute-bound; tune to real solver cost) |
| other authenticated writes | 60 / min / user |

Exceeded → `429` with a `Retry-After` header. Caddy can also do a coarse
connection-rate limit as a first line of defence. Tune all numbers against real
traffic — start conservative.

---

## 7. Frontend architecture

**Pages (App Router):**

- `/` — landing / list of the user's saved designs (or a "start building"
  call-to-action when anonymous).
- `/design/new` and `/design/[id]` — the builder + analysis workspace.
- `/components` — browse / manage the catalogue; "add component" form.
- `/register`, `/login`, `/verify`, `/forgot`, `/reset` — self-service auth
  pages; a "verify your email" banner persists for `pending` accounts.

**Builder workspace** (`/design/[id]`):

- **Component palette** — searchable list of catalogue components, grouped by
  `kind`. Dropdown-select first; drag-from-palette later.
- **Mooring list** — dnd-kit sortable vertical list, index 0 = top. Each row
  shows the component image; reordering updates `position` and the schematic.
- **Environment panel** — water depth, seabed type, current-profile editor
  (add/remove depth rows; add timestamps for a timeseries).
- **"Run analysis" button** — builds `AnalyseRequest` from builder state →
  `POST /v1/analyse`.
- **Results tabs** — each a slice of `AnalyseResponse`:
  - *Summary* — `summary` + `anchor`.
  - *Elements* — `elements[]` table.
  - *Criteria* — `criteria_checks[]` with pass/fail chips.
  - *Warnings* — `warnings[]`.
  - *Errors* — `errors[]`.
- **Schematic** — renders from `elements[].height_mid_m / excursion_m /
  tilt_deg` (and `geometry` node arrays when present). v1: stacked component
  images offset to the solved shape. Later: a proper SVG schematic.

**State:**

- Builder state (element order, overrides, environment) — local React state /
  `useReducer`; the source of truth while editing. Add Zustand only if
  prop-drilling becomes painful.
- Analysis results — **TanStack Query**, cached on `hash(AnalyseRequest)`. A
  re-run with unchanged input is served from cache; a real re-run **overwrites**
  the previous result in place (step 4). Nothing analysis-related is persisted
  until the user saves the design.
- Saved designs / components — TanStack Query against the CRUD endpoints.

**Types:** generated by `openapi-typescript` from the FastAPI OpenAPI schema
into `web/src/lib/api/schema.d.ts`; `openapi-fetch` for a typed client. No
hand-written DTOs.

---

## 8. API surface (v1)

```
POST   /v1/auth/register                               -> 202 (no token; sends verification email)
POST   /v1/auth/login                                  -> { token }   (works for pending accounts)
GET    /v1/auth/verify         ?token=                 -> 204; users.status -> active
POST   /v1/auth/resend-verification { email }          -> 202
POST   /v1/auth/forgot         { email }               -> 202 (sends reset email)
POST   /v1/auth/reset          { token, new_password } -> 204
GET    /v1/auth/me                                     -> current user (incl. status)

GET    /v1/components           ?kind=&q=              -> shared + (own if authed)
POST   /v1/components           (auth)                 -> create private component
PATCH  /v1/components/{id}      (auth, owner)          -> edit own component
DELETE /v1/components/{id}      (auth, owner)          -> soft-delete own component

POST   /v1/analyse             (anonymous OK, rate-limited, stateless)
                                                       -> AnalyseResponse

GET    /v1/moorings             (auth)                 -> own designs
POST   /v1/moorings             (auth)                 -> create design (+ optional analysis snapshot)
GET    /v1/moorings/{id}        (auth, owner)          -> design + elements + current profile
PUT    /v1/moorings/{id}        (auth, owner)          -> replace design (transactional) + snapshot
DELETE /v1/moorings/{id}        (auth, owner)

GET    /v1/moorings/{id}/analyses  (auth, owner)       -> analysis history
```

`PUT /v1/moorings/{id}` writes `moorings` + `mooring_elements` +
`current_profiles` in one transaction and, when an analysis result is included,
snapshots it into `mooring_analyses`.

---

## 9. Local development

```bash
# api/ — Postgres + Redis + MailHog in Docker, FastAPI on the host with reload
cd mooring-app
docker compose up -d db redis mailhog     # MailHog inbox at http://localhost:8025
cd api
python -m venv .venv && .venv/bin/pip install -e ".[dev]" -e ../../mooring-design/submoor
.venv/bin/alembic upgrade head          # runs migrations + CSV seed
.venv/bin/uvicorn mooring_api.main:app --reload

# web/ — Next dev server, points at the local API
cd ../web
npm install
npm run gen:api            # openapi-typescript against the running API
npm run dev
```

Mirrors `OGDB-portal`'s workflow: hot-reload dev for day-to-day, then build the
production images locally (`docker compose build api web`) before deploying —
dev and compiled builds are different code paths and the compiled build catches
a class of bug dev mode doesn't.

`submoor` is installed editable from the sibling `mooring-design/submoor`
checkout during local development; the Docker image pins the released version.

---

## 10. Deployment

Own `docker compose` project on the NREC VM, independent of OGDB / OGDB-portal.

```
services:
  db:       postgres:17            # own named volume, own backup schedule
  redis:    redis:7-alpine         # rate-limit store (later: solver job queue)
  api:      build Dockerfile.api   # uvicorn; DATABASE_URL, REDIS_URL, JWT_SECRET, SMTP_*; runs `alembic upgrade head` on start
  web:      build Dockerfile.web   # next start; API_URL=http://api:3000
  caddy:    caddy:2-alpine         # 80/443, TLS, reverse proxy to web + /v1 to api
```

Production sends real mail through the UiB SMTP relay (`SMTP_*` env). Local dev
adds a `mailhog` service instead — nothing leaves the machine.

Deploy = `git pull && docker compose up -d --build` on the VM (same pattern as
`OGDB-portal`). No shared database, no shared network with OGDB.

Backups: `pg_dump` of the mooring DB on its own cron, separate from OGDB's.

---

## 11. Build phases

1. **`submoor` prep** *(partly done)* — confirm the public surface
   (`solve_static`, `SolveResult`, `DesignCriteria`, `ANCHOR_HOLD_*`); still to
   do: `load_catalogue_from_db()`, tag a release to pin.
2. **`api/` scaffold** ✅ — FastAPI + SQLAlchemy + Alembic; migration = §5 schema
   (`0001_initial_schema.py`, verified against PG17); `scripts/seed_catalogue.py`
   (→ Alembic data migration later); `/healthz`, `/v1/meta`, auth flow,
   `GET /v1/components` working.
3. **Contract v1** ✅ — `schemas.py`, `errors.py`, and `adapter.analyse` wiring
   `submoor` in-process; `/v1/analyse` runs static and time-series analyses;
   `test_no_unmapped_fields` tripwire + invariant-based contract tests passing.
   Still to do: golden-file freezing under `tests/contract/golden/`.
4. **Typed client + `web/` scaffold** ✅ — Next.js 15 / MUI 6 / TanStack Query /
   Biome; `api/openapi.json` (committed) → `openapi-typescript` →
   `web/src/lib/api/schema.d.ts`; `openapi-fetch` client with bearer-token
   middleware; landing page exercises `/v1/meta` + `/v1/components`. `next dev`
   proxies `/v1` + `/healthz` to the API.
5. **`web/` builder** ✅ — `/design/new`: searchable catalogue palette + custom-
   element dialog, dnd-kit sortable element list with per-instance length/height,
   clamp-on list, environment panel (depth / seabed / current-profile rows),
   order-based schematic glyphs, localStorage draft. "Run analysis" builds the
   `AnalyseRequest` → `POST /v1/analyse` → a compact result card (summary +
   the four criteria + errors/warnings + raw JSON). The five polished tabs and
   the solved-shape schematic are phase 6.
6. **Analyse loop** ✅ — `useAnalysis(request)` query keyed on the request
   (TanStack caches on the hash); five results tabs (Summary / Elements /
   Criteria / Warnings / Errors, with counts, Errors auto-focus on failure);
   `SolvedSchematic` SVG from `result.geometry`; a "design changed" stale banner
   → "Re-run analysis" replaces results in place.
7. **Auth** ✅ — `auth/router.py` implements register → resend-verification →
   verify → login → me and forgot → reset (all enumeration-safe: same 202
   whichever); `_issue_token`/`_consume_token` over `user_tokens` (single-use,
   prior tokens invalidated on re-issue); `slowapi` limits on the write
   endpoints. Web: `AuthProvider` (token in localStorage, mirrored to React
   state) + `useAuth`/`use{Register,Verify,Forgot,Reset,ResendVerification}`
   hooks; `/register` `/login` `/verify` `/forgot` `/reset` pages; `AccountMenu`
   in both headers (sign-in / account + unverified chip + resend / sign-out).
   `test_auth.py` (9 tests, Postgres-backed, transaction-rolled-back).
8. **Save / load** — transactional `PUT /v1/moorings/{id}`, analysis snapshot on
   save, design list.
9. **Add-component form** — `POST /v1/components`.
10. **Containerise `web/` + Caddy**; deploy to the VM.
11. **Later** — timeseries (dynamic) analysis UI; computed SVG schematic;
    surface-float and catenary moorings; projects / cruises.

---

## 12. Open questions

1. **App name / repo name** — "Mooring Designer" is a working title.
2. **`submoor` license & repo home** — it is CC0; confirm the GitHub org it
   lives under and the contribution process before the app depends on a tagged
   release.
3. **Anchor safety-factor convention** — `submoor`'s `TODO.md` flags an
   undecided choice (WHOI `1.5×(V + H/0.6)` vs NIWA `1.25×(V + H/1.0)`). The
   `criteria` block in `AnalyseRequest` should let the app pass this explicitly
   rather than inherit a silent default.
4. **UiB SMTP relay** — confirm host, credentials, and the allowed
   from-address / SPF setup with IT before go-live (§6.2).
5. **Rate-limit numbers** (§6.3) are first guesses — tune against real traffic.

---

## 13. References

- `submoor/README.md`, `submoor/TODO.md` — solver status, scope, backlog.
- `submoor/data/catalogue/README.md` — the NIWA catalogue import.
- `OGDB-portal/` — the reference stack (Next.js / API / Postgres / Caddy /
  Docker Compose) this app's topology follows.
- Dewey, R. (1999), *Mooring Design & Dynamics* — the solver's origin.
- Hamilton (1989), DFO Can. Tech. Rep. Hydrogr. Ocean Sci. 119 — design
  criteria (excursion < 10% of length, tilt < 27°, tension < 50% breaking
  load, net positive buoyancy at every level).
