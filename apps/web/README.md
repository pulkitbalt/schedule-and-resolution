# Web

The web application is a React SPA built with Vite, TypeScript, React Router, TanStack Query, Tailwind CSS, Day.js, and a small set of local shadcn-style UI primitives.

It handles presentation and form interaction. Schedule validation and resolution-time calculation remain authoritative on the API.

## Structure

```text
apps/web/src
|-- api
|   |-- client.ts        # fetch wrapper and structured ApiError
|   |-- queries.ts       # endpoint functions and query keys
|   `-- types.ts         # API request/response types
|-- components
|   |-- ui               # small reusable Button, Alert, and Badge primitives
|   |-- AppShell.tsx     # navigation, route focus, page layout
|   `-- PageState.tsx    # reusable loading and error states
|-- constants
|   `-- copy.ts          # user-facing copy and friendly API error messages
|-- features
|   |-- reports
|   |   `-- components   # report result table/cards
|   `-- schedules
|       `-- components   # schedule editor and responsive list
|-- pages                # route-level data fetching and orchestration
|-- utils
|   |-- errors.ts        # safe API error-to-copy mapping
|   `-- time.ts          # user-timezone conversion, display, duration formatting
|-- App.tsx              # route table
|-- main.tsx             # React, router, and QueryClient composition
`-- styles.css           # Tailwind layers and shared field/title styles
```

Tests are colocated with the page, component, client, or utility they cover.

## Routes

| Route | Screen |
| --- | --- |
| `/` | Redirects to `/schedules` |
| `/schedules` | Paginated schedule configuration |
| `/reports` | Create a persisted ticket report |
| `/reports/:ticket_id` | Display a saved resolution-time report |
| Any unknown path | Redirects to `/schedules` |

Nginx uses `try_files` to return `index.html` for SPA routes, so refreshing a deep report URL works in production.

## Application Composition

`main.tsx` creates one TanStack Query client and wraps the app with:

```text
StrictMode
  -> QueryClientProvider
      -> BrowserRouter
          -> App routes
```

Queries have a 15-second stale time and one retry. Mutations do not retry automatically.

`AppShell` owns global navigation and focuses the main content when the route changes. This makes page transitions visible to keyboard and screen-reader users.

## Schedule Screen

`SchedulesPage` owns server orchestration:

- Agent and schedule queries.
- Applied pagination and filter state.
- Create, update, and delete mutations.
- Cache invalidation after successful writes.
- API conflict/error presentation.

Related page state is managed by a reducer so filter apply/clear, pagination, and editor open/close transitions update consistently.

Presentation is split into feature components:

- `ScheduleList`: desktop table and mobile cards.
- `ScheduleEditor`: accessible dialog and schedule form.

The editor uses a reducer for related form fields and errors. The form mounts fresh whenever it opens, so switching schedules cannot briefly display stale values. Selected agent IDs are represented as a `Set` while rendering checkboxes for direct membership checks.

Client validation requires a trimmed name, valid times in the displayed browser timezone, an end after the start, a future start, and at least one agent. Invalid fields receive an associated message and focus. The API remains authoritative.

Existing-schedule updates are optimistic. Before the request, the page cancels schedule queries, snapshots every cached schedule page, and updates the matching row. A failed request restores every snapshot. Success closes the editor, and both outcomes invalidate schedules and agents so the server state refetches in the background. Creates and deletes are not optimistic.

Started schedules are displayed as locked rather than exposing non-focusable disabled actions with tooltip-only explanations.

## Report Screens

`ReportsPage`:

1. Validates date-time inputs in the browser's resolved IANA timezone, rejects zero-length/reversed windows, and rejects future ticket times.
2. Converts raw inputs with `dayjs.tz(rawValue, timeZone).valueOf()`.
3. Creates a minimal ticket through `POST /api/tickets`.
4. Navigates to `/reports/:ticket_id`.

`ReportDetailPage` loads the persisted report and delegates responsive result presentation to `ReportResults`.

The UI formats the API's canonical `business_milliseconds`. It never recalculates schedule intersections in the browser.

## Timezone Handling

HTML `datetime-local` values have no embedded time-zone offset. The application resolves the browser's IANA timezone with `Intl.DateTimeFormat().resolvedOptions().timeZone`, includes that name in date labels, and parses the raw value explicitly with Day.js timezone support.

```text
datetime-local text
  + browser IANA timezone
  -> dayjs.tz(rawValue, timeZone)
  -> Unix milliseconds
  -> API
```

API Unix milliseconds are formatted back into the browser timezone for display. The API and database still operate on timezone-independent instants, and report arithmetic remains UTC epoch arithmetic. A schedule timezone is not persisted because the application stores concrete windows, not recurring wall-clock rules.

## API Client

The web application calls relative `/api` paths:

- Vite proxies `/api` to `http://localhost:8000` during local development.
- Nginx proxies `/api` to `http://api:8000` in Compose.

`api/client.ts` unwraps successful `{ data }` envelopes. Non-success responses become `ApiError` instances carrying the API code, message, status, and optional details.

Known API codes map to friendly copy in `constants/copy.ts`. Unknown errors use a safe fallback rather than exposing raw backend or database messages. User-facing schedule/report text is centralized in the same module so a later i18n layer has one migration point.

TanStack Query keys are centralized in `api/queries.ts`. Schedule mutations invalidate the schedule root and agent roster so list rows and assignment counts stay current.

## Styling

Tailwind provides layout and responsive styles. Only the UI primitives needed by the application are included; there is no full component framework dependency.

The schedule and report result views use tables on desktop and cards on narrow screens. Shared `.field`, `.eyebrow`, and `.page-title` classes live in `styles.css`.

## Run Locally

Start the API on `http://localhost:8000`, then run from the repository root:

```bash
npm ci
npm run dev --workspace apps/web
```

Vite prints the local web URL and proxies API requests to port `8000`.

For the production topology, run:

```bash
docker compose up --build
```

Then open `http://localhost:3000`.

## Test and Build

```bash
npm run typecheck --workspace apps/web
npm run test --workspace apps/web
npm run build --workspace apps/web
```

The frontend test suite covers:

- API envelope and error handling.
- IANA timezone parsing, display round-trips, and duration formatting.
- Schedule filtering, pagination, cache invalidation, and locked states.
- Schedule editor initialization, validation, focus, and payloads.
- Ticket creation, navigation, and mutation errors.
- Report loading, retry, zero-duration agents, and matched schedules.
- Main-content focus after route changes.

Run React Doctor from the root:

```bash
npm exec --workspace apps/web --package react-doctor@latest -- react-doctor --verbose --no-telemetry
```
