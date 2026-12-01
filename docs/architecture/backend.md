# Backend

## Backend (`apps/api`)

### Folder structure

| Path | Responsibility |
| --- | --- |
| `src/server.ts` | Creates and exports `app`, mounts Better Auth before `express.json()`, keeps `GET /api/version`, mounts the Demo Data router, installs error middleware, defines `serveFrontend` and starts listening only in the `import.meta.main` block. |
| `src/auth-config.ts` | Typed Better Auth options shared by the production instance, tests and offline schema generation: email/password, mandatory verification, sessions, rate limits, cookies and trusted origins. |
| `src/auth.ts` | Production Better Auth instance built from environment variables; provides a no-Neon in-memory instance under `NODE_ENV=test`. |
| `src/email.ts` | Resend REST email delivery for verification, password reset and account deletion verification, plus a no-op sender for tests. |
| `src/auth-session.ts` | Converts Express headers to a `Headers` object and exposes the Better Auth session user id to personal-data routes. |
| `src/http-error.ts` | Typed JSON API errors shared by personal-data routes and the single Express error handler. |
| `src/catalog.ts` | Backend Reason→Strategy mapping shared by the seed importer and personal-data routes. |
| `src/personal-validation.ts` | Hand-written validation for personal entry bodies, UUID path parameters, Strategy Feedback and patches. |
| `src/routes/demo-entries.ts` | Defines the read-only `GET /api/demo/entries` route. Parses optional Explorer query parameters through `demo-query.ts`; no write routes. |
| `src/routes/personal-entries.ts` | Authenticated CRUD for personal entries, Strategy Attempts and one-time feedback under `/api/personal`; enforces trusted Origin on mutations. |
| `src/demo-query.ts` | Pure validation, filtering and deterministic sorting for Demo Data Explorer. Runs after the repository read, so no SQL or database collation is needed. |
| `src/demo-titles.ts` | Reads the shared `data/demo-titles.json` and resolves visible/searchable EN/UA Demo Data titles without exposing `seedKey` in the API. |
| `src/repositories/demo-entries.ts` | Repository interface, its `pg` raw-SQL Neon implementation and an in-memory fake for tests. Both read paths convert `Date` values from `TIMESTAMPTZ(3)` columns to the ISO string API shape. |
| `src/repositories/personal-entries.ts` | Lazy `pg` repository for account-mode personal data and an in-memory fake. Every query takes the session user id and converts timestamps to ISO strings. |
| `src/types/demo-entries.ts` | Explicit types, catalog order and exact error bodies shared by the route, query helpers and repository. |
| `src/types/personal-entries.ts` | Explicit personal entry, attempt and repository types used by account-mode routes. |
| `db/001_demo_entries.sql` | Checked-in Demo Data schema, applied manually before `npm run db:seed`; outside the compiled `src/` tree. |
| `db/002_auth.sql` | Additive Better Auth schema (`user`, `session`, `account`, `verification`, `rateLimit`) generated from the current auth options; applied manually, never on startup or during tests. |
| `db/003_personal_entries.sql` | Additive account-mode personal entry table with per-user foreign key and catalog checks. |
| `db/004_personal_strategy_attempts_and_feedback.sql` | Additive Strategy Attempt table with one attempt per entry, a composite user/entry foreign key and immutable feedback rules. |
| `scripts/seed.ts` | Manual `npm run db:seed` command: reads `data/seed.json`, uses its immutable `seedKey` for upserts and a mirror of the §6.5 Reason→Strategy mapping to convert labels to codes and dates to `TIMESTAMPTZ` values. |
| `scripts/generate-auth-schema.ts` | Offline generator for `db/002_auth.sql`; uses Kysely's `DummyDriver` so it writes a SQL file without connecting to a database. |
| `../../data/demo-titles.json` | Canonical EN/UA titles for the 14 fictional Demo Data entries, shared with the frontend and read at runtime by `src/demo-titles.ts`. |

There is no service layer. Demo Data remains read-only; account-mode personal data has authenticated write routes. Do not add folders or layers for future work; add a new route or repository only when a requirement needs it, and record significant decisions in `decisions.md`.

### Runtime and deployment

- In development Node.js runs the TypeScript file directly (`node --watch`); `npm run build` compiles it to `dist/`.
- In production (`npm start` runs `dist/server.js`) Express also serves the built frontend from `apps/web/dist` (`serveFrontend`). Every non-`/api` GET request gets `index.html`. The port comes from `PORT`, then `API_PORT`, then 3001.
- `src/demo-titles.ts` resolves `data/demo-titles.json` with `new URL('../../../data/demo-titles.json', import.meta.url)`. The same path works from `src/` in development/tests and from `apps/api/dist/` in the production build. Render deploys the checked-in root `data/` directory beside `apps/`, so no runtime copy step or new dependency is needed.
- `export const app`, `serveFrontend` and the `import.meta.main` check stay in `server.ts` so tests can import the app without starting a server and production can serve the frontend.

## API endpoints

| Method | Path | Description | Response |
| --- | --- | --- | --- |
| GET | `/api/version` | API name and version | `200 { name, version }` |
| `/api/auth/*splat` | Better Auth endpoints handled by `toNodeHandler`, including email sign-up/sign-in, sign-out, verification, password reset and account deletion | Better Auth JSON responses and HttpOnly session cookies; untrusted mutation origins and rate-limited requests are rejected by Better Auth |
| GET | `/api/demo/entries` | Fictional Demo Data from Neon, optionally searched, filtered and sorted by validated query parameters | `200 { entries }`; `400 { error: { code: "INVALID_DEMO_DATA_QUERY", message: "Invalid Demo Data query." } }`; `500 { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Could not load Demo Data." } }` |
| GET/POST | `/api/personal/entries` | List or create personal entries for the session user | `200 { entries, attempts }`; `201 { entry }`; `400 VALIDATION_ERROR`; `401 UNAUTHENTICATED`; `403 INVALID_ORIGIN` on POST |
| POST | `/api/personal/import` | Import `{ entries, attempts }` from a guest snapshot into the session user's account | `200 { entries: { imported, skipped }, attempts: { imported, skipped } }`; `400 VALIDATION_ERROR`; `401 UNAUTHENTICATED`; `403 INVALID_ORIGIN` |
| GET/PATCH/DELETE | `/api/personal/entries/:entryId` | Read, update or delete one owned entry | `200 { entry, strategyAttempt }`; `200 { entry }`; `204`; `400 VALIDATION_ERROR`; `401`; `403` on mutation; `404 NOT_FOUND` |
| POST | `/api/personal/entries/:entryId/attempts` | Create the single mapped Strategy Attempt for an owned entry | `201 { attempt }`; `401`; `403`; `404`; `409 CONFLICT` |
| GET/DELETE | `/api/personal/attempts/:attemptId` | Read or delete one owned Strategy Attempt | `200 { attempt }`; `204`; `401`; `403` on DELETE; `404` |
| PATCH | `/api/personal/attempts/:attemptId/feedback` | Record Strategy Feedback once | `200 { attempt }`; `400 VALIDATION_ERROR`; `401`; `403`; `404`; `409` when already recorded |

Personal API responses carry `Cache-Control: no-store`, including errors. Handled errors use `{ error: { code, message } }`; unexpected failures return `500 { error: { code: "PERSONAL_DATA_UNAVAILABLE", message: "Could not load personal data." } }`.

Guest imports are limited to 100 entries and 100 attempts per request and remain subject to the JSON byte limit. Oversized imports return `413`. Each server instance allows five authenticated import requests per session user in a 60-second window; excess requests return `429` with `Retry-After`. A multi-instance deployment needs a shared limiter for a global quota.

Import accepts the guest record shapes, ignores supplied ownership fields, and requires each attempt to reference an entry in the same payload. Counts are per record type. Existing records are never overwritten; an existing attempt for an entry also causes the incoming attempt to be skipped. Apply `db/005_personal_guest_import.sql` manually after `004` before enabling this endpoint. No browser import UI is included.

Optional Demo Data query parameters: `q` (trimmed, case-insensitive title search), `reason` (one Reason Code), `sort` (`newest`, `oldest`, `title_az`; default `newest`) and `locale` (`en` or `ua`, used for `title_az`). Unsupported values, duplicate single-value parameters and malformed supported values return the exact `400` body; unknown parameter names are ignored. Requests with no query parameters keep the original response shape and default order. Search matches the stored English `taskDescription` and the known Ukrainian title regardless of `locale`. `newest` orders by `recordedAt` descending, then catalog order, then `id` ascending; `oldest` uses `recordedAt` ascending with the same tie-breaks; `title_az` uses the visible title in the requested locale with `Intl.Collator` in Node, then `recordedAt` descending and `id` ascending. Never rely on PostgreSQL collation. All matching entries are returned; there is no pagination.

An entry's Procrastination Reason is set at creation. Account PATCH requests may omit it or repeat the current Reason Code, but a different code returns `409 CONFLICT` without applying other changes.

## API conventions

- All endpoints live under `/api/...` so the Vite proxy forwards them. Better Auth endpoints are under `/api/auth`; authenticated personal-data CRUD is under `/api/personal`. Demo Data remains read-only.
- Better Auth uses opaque session cookies: HttpOnly, `SameSite=Lax`, Secure on HTTPS, seven-day expiry with one-day sliding renewal. No auth token is written to browser storage. `BETTER_AUTH_URL` is the trusted origin, and Express overwrites `x-client-ip` from `req.ip` before Better Auth applies rate limits.
- Requests and responses use JSON. Success bodies are objects with explicit keys: `{ name, version }` for `GET /api/version`, `{ entries }` for `GET /api/demo/entries`, and `{ entries, attempts }`, `{ entry }`, `{ strategyAttempt }` or `{ attempt }` for personal routes. Each Demo Data `entries` item uses the `ProcrastinationEntry` fields plus an optional `strategyAttempt`, as defined in `docs/requirements.md`.
- Errors use `{ error: { code, message } }`. The invalid-query failure is `400 { error: { code: "INVALID_DEMO_DATA_QUERY", message: "Invalid Demo Data query." } }` and the Demo Data failure is `500 { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Could not load Demo Data." } }`. Personal-data failures use `VALIDATION_ERROR`, `UNAUTHENTICATED`, `INVALID_ORIGIN`, `NOT_FOUND`, `CONFLICT` and `PERSONAL_DATA_UNAVAILABLE`.
- Invalid Demo Data queries are rejected before the repository read. Personal routes reject unauthenticated requests, untrusted mutation origins and invalid bodies before calling the repository. Never leak stack traces or raw error text to clients.
- Route handlers validate input, call the repository interface and apply the pure query helpers in `demo-query.ts`; SQL stays in `repositories/demo-entries.ts`. Filtering and sorting run on the repository result, so both the SQL and in-memory repositories behave identically.

## Backend rules

- `GET /api/version` is parameterless. `GET /api/demo/entries` accepts only the four documented optional query parameters; validate them with `demo-query.ts`, ignore unknown names and do not add `404` paths or write routes that the contract does not define.
- Use one consistent JSON response and error shape across endpoints, and document it in `README.md`.
- Install a single error-handling middleware in `server.ts` now, as recorded in `decisions.md`. Express 5 forwards errors thrown in `async` handlers to it; the Demo Data route uses it to return the exact JSON failure from the API contract.
- Demo Data is read-only. Guest personal entries stay in browser storage and are never sent to the API. Account-mode personal entries, attempts and feedback use `/api/personal`; guest import and frontend account UI remain Phase 2B.
- Better Auth owns all identity/session tables and endpoints; do not hand-write password hashing, session tokens or reset logic. Mount `/api/auth/*splat` before `express.json()` so Better Auth receives the raw request stream. Personal routes enforce their own trusted-Origin check because direct `auth.api` calls bypass the auth handler's CSRF checks.
- Demo Data database access sits behind the repository layer in `repositories/demo-entries.ts`, separating it from API logic, so tests can substitute an in-memory fake and the SQL implementation stays localized.
- Use the `pg` driver with explicit parameterized `SELECT` statements and read `DATABASE_URL` from the environment. Do not add an ORM or query builder for the MVP.
- Neon PostgreSQL stores fictional Demo Data, Better Auth identity/session tables and authenticated account-mode personal data. Guest personal records remain in browser storage. Do not add an ORM or query builder.
- Apply `db/001_demo_entries.sql` manually to Neon before `npm run db:seed`, then additive `db/002_auth.sql`, `db/003_personal_entries.sql` and `db/004_personal_strategy_attempts_and_feedback.sql`. Never run migrations automatically during tests, startup or implementation. Regenerate `002_auth.sql` with `node apps/api/scripts/generate-auth-schema.ts` when auth options change; the generator writes only the local SQL file.
- Seeding `data/seed.json` is manual and idempotent, not an application-startup step. `npm run db:seed` runs `apps/api/scripts/seed.ts`, which copies each fixture row's immutable `seedKey` into `seed_key`, upserts entries on that column and attempts on `entry_id`; reruns do not create duplicates or change existing `id`s (see `decisions.md`). `seedKey` is import metadata and never appears in API responses.

## Tests

- Import `app` from `server.ts` with Supertest; do not open a network port in unit tests.
- Test routes with the in-memory repository fake rather than a live Neon database; the fake must return ISO 8601 strings with milliseconds, matching the real repository's `Date` → `toISOString()` mapping.
- Cover the default/no-query response shape and order, every supported query combination, the exact `400` invalid-query body, unknown-parameter compatibility and the exact `500` Demo Data failure response with Supertest. Test `demo-query.ts` directly for validation and tie-break rules, and assert that `data/demo-titles.json` still covers every canonical `data/seed.json` title. Do not add not-found tests for endpoints that have no per-resource lookup.
- Auth tests use the initialized in-memory adapter and mocked email/Resend fetch; never connect to Neon or send email. `auth-config.test.ts` covers options and email dispatch, `auth.test.ts` covers environment validation, `email.test.ts` covers Resend requests and failures, and `auth-integration.test.ts` covers Express mounting order, trusted client IP, mandatory verification, session cookies, origin rejection and rate limiting.
- Personal-data tests use the in-memory repository and either an injected session reader or real Better Auth sessions. `personal-validation.test.ts` covers field rules, `personal-routes.test.ts` covers CRUD, one-time feedback, validation, CSRF and account isolation, and `personal-auth-integration.test.ts` proves per-user isolation with real session cookies.
