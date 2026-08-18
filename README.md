# Schedule and Resolution Time

A full-stack application for configuring concrete support schedules and calculating how much scheduled time each agent spent within a ticket's start/end window. Users enter and view times in their browser timezone; the system persists and calculates concrete UTC instants.

## Quick Start

Requirements:

- Docker with Docker Compose
- Ports `3000` and `8000` available on the host

Start the complete application:

```bash
docker compose up --build -d
```

Populate the demo agent roster and sample data when needed:

```bash
docker compose run --rm api npm run prisma:seed
```

Open the web UI at `http://localhost:3000`. The API is also available directly at `http://localhost:8000`. The seed is deterministic and idempotent, but it is never run automatically during API startup.

The demo seed creates five agents, twelve completed schedules from August 10-14, 2026, three editable upcoming schedules on August 24-25, 2026, and five tickets. A useful baseline report is:

```text
http://localhost:3000/reports/c1d5fbdb-6f81-4f4a-9cd0-a2b7c8e7d401
```

Expected business time for that ticket:

- Asha Patel: 6 hours
- Marco Silva: 4 hours
- Lena Okafor: 4 hours
- Noor Rahman: 2 hours
- Diego Morales: 0 hours

The startup command:

1. Starts PostgreSQL 16.
2. Waits for PostgreSQL to become healthy.
3. Applies committed Prisma migrations.
4. Starts the Node 26 Fastify API.
5. Waits for the API and database health check.
6. Serves the React SPA through Nginx.

Stop containers while retaining database data:

```bash
docker compose down
```

Delete containers and reset all local database data:

```bash
docker compose down -v
```

Optional database settings can be copied from `.env.example` to `.env`. The Compose defaults work without an `.env` file.

## What It Does

### Schedule configuration

The schedule screen lets a user:

- Browse concrete schedule windows with pagination.
- Filter schedules by agent and a date range in the browser's timezone.
- Create future schedules and assign one or more agents.
- Edit or delete schedules that have not started.
- See active and completed schedules as immutable history.

An agent can have multiple schedules, but two schedules for the same agent cannot overlap. Adjacent windows are allowed.

### Resolution report

The report screen accepts a ticket start and end in the browser's resolved IANA timezone. Submitting it:

1. Persists a minimal ticket containing the start and end instants.
2. Navigates to a stable report URL.
3. Loads all agents and their schedules that intersect the ticket.
4. Calculates each intersection using UTC Unix milliseconds.
5. Displays business time for every agent, including zero-time agents.

Refreshing a report URL recalculates the result from the persisted ticket and immutable schedule history.

## System Flow

```text
Browser
  -> Nginx on localhost:3000
      -> React SPA for pages and assets
      -> /api/* proxy
          -> Fastify API on api:8000
              -> Prisma
                  -> PostgreSQL on db:5432
```

All three services run on the explicit `schedule-network` Compose network. Only Nginx is published to the host.

### Schedule write flow

```text
React form
  -> Unix millisecond JSON
  -> Zod transport schema
  -> ScheduleService
  -> serializable Prisma transaction
  -> lock affected agents
  -> reject overlapping windows
  -> write schedule and assignments atomically
```

### Report calculation flow

```text
Persisted ticket
  -> load complete agent roster
  -> load intersecting schedules per agent
  -> clip schedules to the ticket window
  -> merge intersections defensively
  -> sum exact milliseconds
  -> return all agents in stable name order
```

The canonical duration is `business_milliseconds`. Seconds and hours are derived response fields.

## Data Model

PostgreSQL stores four application tables:

- `agents`: support-agent roster, populated by the on-demand demo seed for this assignment.
- `schedules`: concrete UTC start/end windows.
- `schedule_assignments`: many-to-many links between agents and schedules.
- `tickets`: minimal persisted report inputs.

IDs and timestamps are supplied by the application. The schema intentionally has no database-generated UUIDs, `now()` defaults, ORM-managed update timestamps, or database `CHECK` constraints. Primary keys, foreign keys, indexes, and unique constraints remain database-enforced.

PostgreSQL stores all schedule and ticket instants as `TIMESTAMPTZ`. API requests and responses use Unix milliseconds.

The web application resolves the browser's IANA timezone with `Intl.DateTimeFormat`. It interprets `datetime-local` input in that timezone and formats API instants back into the same timezone. The timezone name is shown in the interface; it is not stored with schedules because schedules are concrete instants rather than recurring wall-clock rules.

## Repository Structure

```text
.
|-- apps
|   |-- api
|   |   |-- prisma        # schema, migrations, deterministic seed
|   |   `-- src           # Fastify routes, schemas, services, utilities
|   `-- web
|       `-- src           # React pages, features, API client, UI components
|-- docs
|   |-- assignment.md     # original assignment
|   |-- design.md         # architecture and product decisions
|   `-- ai-transcript.md  # AI conversation transcript
|-- docker-compose.yml
`-- package.json          # npm workspace commands
```

More detail:

- [`apps/api/README.md`](apps/api/README.md)
- [`apps/web/README.md`](apps/web/README.md)
- [`docs/design.md`](docs/design.md)

## Development

Node.js 26 and PostgreSQL are required when running outside Docker.

Install dependencies and generate Prisma Client:

```bash
npm ci
npm run prisma:generate
```

Set `DATABASE_URL` to a PostgreSQL database reachable from the host:

```bash
export DATABASE_URL="postgresql://app:password@localhost:5432/schedule_resolution"
npm run prisma:migrate:deploy
```

Run `npm run prisma:seed` only when demo data is required.

Start the API and web development servers in separate terminals:

```bash
npm run dev --workspace apps/api
```

```bash
npm run dev --workspace apps/web
```

The API listens on `http://localhost:8000`. Vite serves the SPA on its printed development URL and proxies `/api` to port `8000`.

## Verification

Run all workspace checks:

```bash
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

Run the focused PostgreSQL integration suite with a dedicated migrated database:

```bash
export INTEGRATION_DATABASE_URL="postgresql://app:password@localhost:5432/schedule_resolution_integration"
DATABASE_URL="$INTEGRATION_DATABASE_URL" npm run prisma:migrate:deploy
npm run test:integration
```

Run React Doctor from the web workspace:

```bash
npm exec --workspace apps/web --package react-doctor@latest -- react-doctor --verbose --no-telemetry
```

Validate and smoke-test Compose:

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl -i http://localhost:3000/api/healthz
curl -i http://localhost:8000/api/healthz
curl -i http://localhost:3000/api/agents
curl -i "http://localhost:3000/api/schedules?page=1&page_size=10&include_agents=true"
```

Inspect service logs:

```bash
docker compose logs --no-color api
docker compose logs --no-color web
```

## Configuration

| Variable | Default | Used by |
| --- | --- | --- |
| `POSTGRES_USER` | `app` | PostgreSQL and Compose API URL |
| `POSTGRES_PASSWORD` | `local-development-only` | PostgreSQL and Compose API URL |
| `POSTGRES_DB` | `schedule_resolution` | PostgreSQL and Compose API URL |
| `DATABASE_URL` | Built by Compose | Prisma and API |
| `HOST` | `0.0.0.0` | API listener |
| `PORT` | `8000` | API listener |

Passwords containing URL-reserved characters must be URL-encoded when used in `DATABASE_URL`.
