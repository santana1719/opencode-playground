# Backend

## Backend (`apps/api`)

### Folder structure

| Path | Responsibility |
| --- | --- |
| `src/server.ts` | Creates and exports `app`, installs `express.json()`, keeps `GET /api/version`, mounts the Demo Data router, installs error middleware, defines `serveFrontend` and starts listening only in the `import.meta.main` block. |
| `src/routes/demo-entries.ts` | Defines the read-only `GET /api/demo/entries` route. Parses optional Explorer query parameters through `demo-query.ts`; no write routes. |
| `src/demo-query.ts` | Pure validation, filtering and deterministic sorting for Demo Data Explorer. Runs after the repository read, so no SQL or database collation is needed. |
| `src/demo-titles.ts` | Reads the shared `data/demo-titles.json` and resolves visible/searchable EN/UA Demo Data titles without exposing `seedKey` in the API. |
| `src/repositories/demo-entries.ts` | Repository interface, its `pg` raw-SQL Neon implementation and an in-memory fake for tests. Both read paths convert `Date` values from `TIMESTAMPTZ(3)` columns to the ISO string API shape. |
| `src/types/demo-entries.ts` | Explicit types, catalog order and exact error bodies shared by the route, query helpers and repository. |
| `db/001_demo_entries.sql` | Checked-in Demo Data schema, applied manually before `npm run db:seed`; outside the compiled `src/` tree. |
| `scripts/seed.ts` | Manual `npm run db:seed` command: reads `data/seed.json`, uses its immutable `seedKey` for upserts and a mirror of the §6.5 Reason→Strategy mapping to convert labels to codes and dates to `TIMESTAMPTZ` values. |
| `../../data/demo-titles.json` | Canonical EN/UA titles for the 14 fictional Demo Data entries, shared with the frontend and read at runtime by `src/demo-titles.ts`. |

There is no service layer and no write route in the MVP. Do not add folders or layers for future work; add a new route or repository only when a requirement needs it, and record significant decisions in `decisions.md`.

### Runtime and deployment

- In development Node.js runs the TypeScript file directly (`node --watch`); `npm run build` compiles it to `dist/`.
- In production (`npm start` runs `dist/server.js`) Express also serves the built frontend from `apps/web/dist` (`serveFrontend`). Every non-`/api` GET request gets `index.html`. The port comes from `PORT`, then `API_PORT`, then 3001.
- `src/demo-titles.ts` resolves `data/demo-titles.json` with `new URL('../../../data/demo-titles.json', import.meta.url)`. The same path works from `src/` in development/tests and from `apps/api/dist/` in the production build. Render deploys the checked-in root `data/` directory beside `apps/`, so no runtime copy step or new dependency is needed.
- `export const app`, `serveFrontend` and the `import.meta.main` check stay in `server.ts` so tests can import the app without starting a server and production can serve the frontend.

## API endpoints

| Method | Path | Description | Response |
| --- | --- | --- | --- |
| GET | `/api/version` | API name and version | `200 { name, version }` |
| GET | `/api/demo/entries` | Fictional Demo Data from Neon, optionally searched, filtered and sorted by validated query parameters | `200 { entries }`; `400 { error: { code: "INVALID_DEMO_DATA_QUERY", message: "Invalid Demo Data query." } }`; `500 { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Could not load Demo Data." } }` |

Optional Demo Data query parameters: `q` (trimmed, case-insensitive title search), `reason` (one Reason Code), `sort` (`newest`, `oldest`, `title_az`; default `newest`) and `locale` (`en` or `ua`, used for `title_az`). Unsupported values, duplicate single-value parameters and malformed supported values return the exact `400` body; unknown parameter names are ignored. Requests with no query parameters keep the original response shape and default order. Search matches the stored English `taskDescription` and the known Ukrainian title regardless of `locale`. `newest` orders by `recordedAt` descending, then catalog order, then `id` ascending; `oldest` uses `recordedAt` ascending with the same tie-breaks; `title_az` uses the visible title in the requested locale with `Intl.Collator` in Node, then `recordedAt` descending and `id` ascending. Never rely on PostgreSQL collation. All matching entries are returned; there is no pagination.

## API conventions

- All endpoints live under `/api/...` so the Vite proxy forwards them; there are no write endpoints in the MVP.
- Requests and responses use JSON. Success bodies are objects with explicit keys: `{ name, version }` for `GET /api/version` and `{ entries }` for `GET /api/demo/entries`. Each `entries` item uses the `ProcrastinationEntry` fields plus an optional `strategyAttempt`, as defined in `docs/requirements.md`.
- Errors use `{ error: { code, message } }`. The invalid-query failure is `400 { error: { code: "INVALID_DEMO_DATA_QUERY", message: "Invalid Demo Data query." } }` and the Demo Data failure is `500 { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Could not load Demo Data." } }`.
- Invalid Demo Data queries are rejected before the repository read; every other failure maps to Demo Data unavailability. Never leak stack traces or raw error text to clients.
- Route handlers validate input, call the repository interface and apply the pure query helpers in `demo-query.ts`; SQL stays in `repositories/demo-entries.ts`. Filtering and sorting run on the repository result, so both the SQL and in-memory repositories behave identically.

## Backend rules

- `GET /api/version` is parameterless. `GET /api/demo/entries` accepts only the four documented optional query parameters; validate them with `demo-query.ts`, ignore unknown names and do not add `404` paths or write routes that the contract does not define.
- Use one consistent JSON response and error shape across endpoints, and document it in `README.md`.
- Install a single error-handling middleware in `server.ts` now, as recorded in `decisions.md`. Express 5 forwards errors thrown in `async` handlers to it; the Demo Data route uses it to return the exact JSON failure from the API contract.
- Demo Data is read-only: there are no personal-write endpoints. Personal Procrastination Entries, Strategy Attempts and Strategy Feedback are never sent to the API.
- Demo Data database access sits behind the repository layer in `repositories/demo-entries.ts`, separating it from API logic, so tests can substitute an in-memory fake and the SQL implementation stays localized.
- Use the `pg` driver with explicit parameterized `SELECT` statements and read `DATABASE_URL` from the environment. Do not add an ORM or query builder for the MVP.
- Neon PostgreSQL is the agreed storage for fictional Demo Data only. Do not add a database, ORM, authentication or new dependency for personal data.
- Apply `db/001_demo_entries.sql` manually to Neon before `npm run db:seed`; the repository and seed import use only the tables and columns defined there (see `data-model.md`).
- Seeding `data/seed.json` is manual and idempotent, not an application-startup step. `npm run db:seed` runs `apps/api/scripts/seed.ts`, which copies each fixture row's immutable `seedKey` into `seed_key`, upserts entries on that column and attempts on `entry_id`; reruns do not create duplicates or change existing `id`s (see `decisions.md`). `seedKey` is import metadata and never appears in API responses.

## Tests

- Import `app` from `server.ts` with Supertest; do not open a network port in unit tests.
- Test routes with the in-memory repository fake rather than a live Neon database; the fake must return ISO 8601 strings with milliseconds, matching the real repository's `Date` → `toISOString()` mapping.
- Cover the default/no-query response shape and order, every supported query combination, the exact `400` invalid-query body, unknown-parameter compatibility and the exact `500` Demo Data failure response with Supertest. Test `demo-query.ts` directly for validation and tie-break rules, and assert that `data/demo-titles.json` still covers every canonical `data/seed.json` title. Do not add not-found tests for endpoints that have no per-resource lookup.
