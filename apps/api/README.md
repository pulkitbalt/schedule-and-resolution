# API

The API is a Node 26 TypeScript service built with Fastify, Prisma, Zod, Day.js, and PostgreSQL.

It owns schedule validation, concurrent overlap prevention, ticket persistence, and resolution-time calculation. The React application does not calculate business time.

## Structure

```text
apps/api
|-- prisma
|   |-- migrations       # committed PostgreSQL migrations
|   |-- schema.prisma    # ORM data model
|   `-- seed.ts          # deterministic idempotent seed
|-- src
|   |-- lib              # errors, injected dependencies, time conversion, parsing
|   |-- routes           # HTTP status, headers, request parsing, service delegation
|   |-- schemas          # Zod transport schemas and inferred request types
|   |-- services         # domain rules, persistence, calculations
|   `-- server.ts        # Fastify composition, error handling, startup
|-- Dockerfile
|-- package.json
`-- tsconfig.json
```

Tests live beside the code they cover. Route tests use Fastify injection and service fakes. Service and utility tests exercise domain behavior without requiring a database for the normal unit-test run.

## Request Lifecycle

```text
HTTP request
  -> Fastify route
  -> Zod schema and parseInput
  -> service method
  -> Prisma transaction/query
  -> serialized { data } response
```

Responsibilities are intentionally separated:

- `routes`: HTTP-only concerns such as parameters, status codes, `Location`, and response envelopes.
- `schemas`: request shape, UUID syntax, Unix-millisecond syntax, pagination bounds, and transport coercion.
- `services`: domain invariants, schedule immutability, overlap checks, IDs, timestamps, and persistence.
- `lib`: reusable technical utilities that do not belong to one resource.

## API Contract

All routes use the `/api` prefix. Successful JSON responses use:

```json
{
  "data": {}
}
```

Errors use:

```json
{
  "error": {
    "code": "invalid_request",
    "message": "Request validation failed",
    "details": {}
  }
}
```

`details` is optional. Unknown routes and known Fastify client errors use the same envelope. Unexpected errors return a generic `500` without exposing Prisma or stack details.

All API timestamps are safe-integer Unix milliseconds. Services convert them to JavaScript `Date` objects before Prisma writes PostgreSQL `TIMESTAMPTZ` values.

Ticket creation rejects zero-length or reversed windows with `400 invalid_time_range`. It also rejects a start or end after the injected current time with `400 ticket_in_future`. Schedule range violations remain domain validation errors with status `422`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/healthz` | Verify the API can query PostgreSQL |
| `GET` | `/api/agents` | List agents and assignment counts |
| `GET` | `/api/schedules` | List and filter schedules with pagination |
| `GET` | `/api/schedules/:schedule_id` | Fetch one schedule and assignments |
| `POST` | `/api/schedules` | Create a future schedule |
| `PUT` | `/api/schedules/:schedule_id` | Replace a future schedule |
| `DELETE` | `/api/schedules/:schedule_id` | Delete a future schedule |
| `POST` | `/api/tickets` | Persist a minimal ticket window |
| `GET` | `/api/tickets/:ticket_id` | Fetch a persisted ticket |
| `GET` | `/api/tickets/:ticket_id/resolution-time` | Calculate business time for every agent |

Created resources return `201 Created` and a canonical `Location` header. Successful deletes return `204 No Content`.

### Schedule listing

`GET /api/schedules` supports:

| Query parameter | Default | Meaning |
| --- | --- | --- |
| `page` | `1` | One-based page number |
| `page_size` | `25` | Rows per page, maximum `100` |
| `agent_id` | none | Only schedules assigned to this agent |
| `start_at_from` | none | Schedule starts at or after this Unix millisecond |
| `end_at_to` | none | Schedule ends at or before this Unix millisecond |
| `include_agents` | `false` | Include assigned-agent summaries |

Results are ordered by `start_at`, then ID, so pagination is stable.

## Schedule Rules

A schedule is one concrete half-open UTC window: `[start_at, end_at)`.

- `end_at` must be greater than `start_at`.
- New schedules must start in the future.
- A schedule cannot be changed or deleted after it starts.
- At least one unique agent must be assigned.
- Schedules for one agent cannot overlap.
- Adjacent schedules are valid because the end instant is excluded.

The overlap predicate is:

```text
existing.start_at < candidate.end_at
AND existing.end_at > candidate.start_at
```

### Concurrent writes

Schedule writes run in a serializable transaction. The service locks affected agent rows in stable ID order, checks overlap, then writes the schedule and assignments atomically. Updates lock both previous and requested agents. Serializable failures are retried a bounded number of times and exhausted retries become `503 service_unavailable`.

This prevents two concurrent requests from assigning overlapping schedules to the same agent after both independently pass validation.

## Report Calculation

The report service loads the complete agent roster and only schedule assignments that intersect the ticket window. For each agent it:

1. Clips every matching schedule to the ticket boundaries.
2. Drops empty intersections.
3. Merges intersections defensively.
4. Sums exact Unix milliseconds.
5. Returns derived seconds and hours.

The full roster query ensures unassigned agents and agents without matching schedules still appear with zero business time.

## Deterministic Values

The API injects two dependencies:

- `Clock`: supplies the current `Date` for status checks and audit timestamps.
- `IdGenerator`: supplies application-owned UUIDs.

Tests use fixed implementations. Prisma models do not use `@default(uuid())`, `@default(now())`, or `@updatedAt`.

## Run Locally

From the repository root:

```bash
npm ci
npm run prisma:generate
export DATABASE_URL="postgresql://app:password@localhost:5432/schedule_resolution"
npm run prisma:migrate:deploy
npm run dev --workspace apps/api
```

The application does not seed during startup. Populate deterministic demo data explicitly when needed:

```bash
npm run prisma:seed
```

The seed contains five agents, twelve completed schedules across August 10-14, 2026, three editable upcoming schedules on August 24-25, 2026, and five report-ready tickets. Ticket `c1d5fbdb-6f81-4f4a-9cd0-a2b7c8e7d401` spans Monday 10:00-18:00 UTC and is the simplest calculation baseline.

Optional listener settings:

```bash
export HOST=0.0.0.0
export PORT=8000
```

The recommended full-stack path remains `docker compose up --build` from the repository root.

## Test and Build

```bash
npm run typecheck --workspace apps/api
npm run test --workspace apps/api
npm run build --workspace apps/api
```

The normal API test command discovers every `src/**/*.test.ts` file.

Run the two focused PostgreSQL integration checks against a dedicated migrated database:

```bash
export INTEGRATION_DATABASE_URL="postgresql://app:password@localhost:5432/schedule_resolution_integration"
DATABASE_URL="$INTEGRATION_DATABASE_URL" npm run prisma:migrate:deploy
npm run test:integration
```

Test coverage includes:

- Request and error envelopes.
- Route statuses and `Location` headers.
- Pagination/filter delegation.
- Service-level range and schedule validation.
- Schedule overlap and immutability behavior.
- Ticket persistence and report assembly.
- UTC conversion, injected dependencies, and pure report arithmetic.

The integration suite verifies real schedule/assignment persistence and concurrent overlap protection without making ordinary unit tests depend on PostgreSQL.

## Process Lifecycle

Container startup applies migrations and starts the API. Seeding remains an explicit local/demo operation.

The production process listens for `SIGINT` and `SIGTERM`. The first signal stops new requests through `app.close()`, waits for in-flight requests and Prisma shutdown, and allows up to 30 seconds. A shutdown failure or timeout exits non-zero. Repeated signals do not start duplicate shutdown work.
