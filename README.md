# QuickOps - Ops Queue

Request triage and deterministic assignment queue built with Next.js, TypeScript, and SQLite (`better-sqlite3`).

## Setup and run

```bash
npm install
npm run dev
```

Open http://localhost:3000. On first run, the app creates `data/quickops.db` and loads the agents and requests from `seed.json`.

To run the production build:

```bash
npm run build
npm start
```

Other commands:

```bash
npm test      # run Vitest suite
npm run lint  # run ESLint
```

If you want to start over with fresh seed data, delete `data/quickops.db` (and its `-wal`/`-shm` files if present) and restart the server. You can also point to a different database file with the `DATABASE_PATH` environment variable.

## Demo

A short screen recording of the running queue is included at [`docs/demo.mp4`](docs/demo.mp4).

## API routes

### `GET /api/agents`
Returns all agents along with their current `usedPoints` and `remainingPoints`.

### `GET /api/requests`
Returns all requests ordered by `priority`, `createdAt`, then `id`.

Optional query params:
- `priority`: `1`, `2`, or `3`
- `status`: `all` (default), `assigned`, or `unassigned`

Returns `400` if a filter value is invalid.

### `POST /api/requests`
Creates a new unassigned request with a server-generated `id` (`R110`, `R111`, ...) and ISO `createdAt`.

Request body (`application/json`):
- `title`: string, 3-120 characters (trimmed before checking)
- `priority`: integer `1`, `2`, or `3`
- `skill`: `api`, `ui`, `data`, or `security`
- `effortPoints`: integer `1`-`5`

Error responses:
- `415` if `Content-Type` is not `application/json`
- `400` for malformed JSON
- `422` with per-field errors in `error.fields` for invalid input

### `POST /api/assignments/run`
Runs the assignment pass inside a SQLite transaction and returns:

```json
{
  "assignedCount": 6,
  "assigned": [{ "requestId": "R101", "agentId": "A2" }],
  "unassignedIds": ["R105", "R106", "R108"],
  "unassigned": [{ "requestId": "R105", "reason": "no_matching_skill" }]
}
```

## Design notes

### Data model
Two SQLite tables in WAL mode with foreign keys enabled:
- `agents`: `id`, `name`, `skills` (JSON array), `capacity_points`
- `requests`: `id`, `title`, `priority`, `created_at` (ISO UTC), `skill`, `effort_points`, `assigned_agent_id` (nullable FK to `agents`), `unassigned_reason` (`no_matching_skill`, `no_capacity`, or `NULL`)

Database `CHECK` constraints enforce valid priorities, skills, effort range, and prevent a row from having both an `assigned_agent_id` and an `unassigned_reason`. Seeding only runs when `agents` is empty, so restarts preserve created requests and assignments.

### Assignment algorithm
`src/lib/assignment.ts` is a pure function:
1. Subtract effort from every agent's capacity for requests that are already assigned.
2. Filter to unassigned requests and sort by `priority` ascending, `Date.parse(createdAt)` ascending, then numeric ID (`Intl.Collator` with `numeric: true` so `R9` sorts before `R10`).
3. For each pending request, filter agents whose `skills` include the required skill. If none match, record `no_matching_skill`.
4. Among skilled agents with enough remaining capacity, pick the one with the most capacity left after taking the request. Break ties by lowest numeric agent ID. If none can fit it, record `no_capacity`.
5. Update remaining capacity in memory as each decision is made.

`runAssignment` wraps reading, deciding, and writing in one SQLite transaction with `AND assigned_agent_id IS NULL` on updates. Existing assignments are never changed, so running it twice with no new requests assigns `0` and leaves the state identical.

### Assumptions
- `unassignedReason` stays `null` for newly added requests until an assignment run runs against them; the UI shows "Waiting for the next run".
- Strict JSON typing is enforced for API input (for example, `"2"` is rejected for `priority` or `effortPoints`).
- Request IDs continue the seed's `R`-prefixed sequence (`R110`, `R111`, ...).
- IDs are compared numerically when breaking ties (`A9` before `A10`, `R9` before `R10`).
- Agent capacity is computed dynamically from assigned requests rather than stored as a separate mutable column, so it cannot drift out of sync.

### One improvement with more time
I would add optimistic concurrency or a lightweight edit/cancel flow for unassigned requests, plus end-to-end Playwright coverage for the add-request → filter → run-assignment UI flow.
