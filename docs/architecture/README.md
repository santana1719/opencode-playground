# Architecture

This folder records **how** the application is built and **why**. Keep it short and up to date: AI agents read it before every task (`docs/architecture/README.md` and `docs/architecture/decisions.md` are loaded automatically through `opencode.jsonc`), and so will anyone who reviews your project.

| File | Purpose |
| --- | --- |
| `README.md` | Overview of the system parts, communication and cross-cutting rules. |
| `data-model.md` | Stored entities, relations, keys and constraints. |
| `backend.md` | Backend structure, API conventions and rules. |
| `frontend.md` | Frontend structure, components, state management and rules. |
| `decisions.md` | Decision log, newest first. |

## Current implementation

`apps/web` implements Stories 1–5 from `docs/requirements.md`: personal Procrastination Entries and Strategy Attempts stay in browser storage, a personal entry card can create one Strategy Suggestion, the user can record Strategy Feedback once on that card, `Basic Insights` shows Reason Frequency from personal entries only, and the read-only `Demo Data` section implements the `Demo Data Explorer` with search, Procrastination Reason filtering and locale-aware sorting. The single-page UI offers EN/UA localization, shared EN/UA translations for the 14 fictional Demo Data titles, and a light/dark theme with persisted preferences. `apps/api` implements the read-only Demo Data feature: a checked-in SQL schema, an idempotent seed command and `GET /api/demo/entries` with validated optional query parameters behind a router/repository split. Phase 1 adds a Better Auth identity foundation: email/password registration with mandatory verification, database-backed sessions, HttpOnly cookies, rate limiting, Resend email delivery and additive auth schema. Phase 2A adds authenticated personal-data CRUD endpoints with per-user isolation and CSRF protection; account UI, guest import and account-mode frontend persistence remain Phase 2B.

| Part | Location | Technology |
| --- | --- | --- |
| Frontend | `apps/web` | React 19, TypeScript, Vite, Tailwind CSS 4 starter page |
| Backend | `apps/api` | Node.js, Express 5, TypeScript with `src/routes/`, `src/repositories/`, `src/types/`, `db/` and `scripts/` |
| Unit tests | `apps/*/src/**/*.test.ts(x)` | Vitest, React Testing Library, Supertest |
| End-to-end tests | `e2e/` | Playwright |
| Workspace | root `package.json` | npm workspaces |

## How the applications communicate

```
Browser ──► Vite dev server (localhost:5173) ──/api/*──► Express (localhost:3001)
```

- The frontend uses relative URLs such as `fetch('/api/version')` and `fetch('/api/demo/entries')`.
- In development, the Vite proxy (`apps/web/vite.config.ts`) forwards every `/api/*` request to Express. The browser sees a single origin, so no CORS setup is needed.
- Ports can be changed with the `API_PORT` and `WEB_PORT` environment variables.
- In production there is no Vite: Express serves the frontend and the API from the same origin, so relative `/api` URLs keep working and still no CORS is needed. The whole application deploys as one Node.js web service (build: `npm run build`, start: `npm start`).

## Tests

- Unit tests live beside code in `apps/*/src/**/*.test.ts(x)`: Supertest for API routes and React Testing Library with mocked `fetch` for UI.
- `e2e/` contains a smoke test for `/api/version`, specs for Stories 1–5, including the `Basic Insights` chart, `explore-demo-data.spec.ts` for query parameters and privacy, localization/theme coverage, and `dark-theme.spec.ts` for computed AA contrast, feedback states, selector alignment and responsive overflow at 360/768/1280 px. No test sends personal `ProcrastinationEntry` or `StrategyAttempt` data to the API.

## Cross-cutting rules

- **Personal data boundary:** Guest personal `ProcrastinationEntry` and `StrategyAttempt` records still stay in browser storage. Phase 2A adds account-mode personal records under authenticated `/api/personal/*` routes in Neon; every query is scoped to the session user. Neon also holds fictional Demo Data and Better Auth identity/session tables. Frontend account UI and guest import are not implemented yet.
- **Errors:** API endpoints return JSON errors with the status codes defined by the contract. An invalid Demo Data query is `400 { error: { code: "INVALID_DEMO_DATA_QUERY", message: "Invalid Demo Data query." } }`; Demo Data unavailability is `500 { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Could not load Demo Data." } }`. See `backend.md` for endpoint conventions.
- **Validation:** Validate form input before storing it; validate all supported Demo Data query parameters before reading Demo Data. The fixed validation rules and exact UI messages are in `docs/requirements.md`. Procrastination Reasons and Strategies come only from the predefined catalog.
- **Preferences:** UI language and theme use `unstuck.locale.v1` and `unstuck.theme.v1` in localStorage. English is the default; the saved theme wins over the system color scheme. These keys are separate from personal-data storage and never hold entries or attempts.
- **Configuration:** The API port comes from `PORT`, then `API_PORT`, then 3001. Development ports can be changed with `API_PORT` and `WEB_PORT`. Use `npm run build` to build and `npm start` to run the production service.
- **Environment:** Secrets such as the database URL (`DATABASE_URL`) come from environment variables, never from committed files. On Render they are configured in the dashboard, not in the repository.
- **Code reuse and consistency:** Use the terms in `docs/glossary.md` exactly in code, UI and tests. Reuse the frontend catalog, dictionaries, shared Demo Data title data, validation helpers, storage helper, API functions and Demo Data repository instead of duplicating constants, messages or I/O code. Both apps read `data/demo-titles.json` through their own `src/demo-titles.ts`; the API contract still does not expose `seedKey`. The §6.5 Reason→Strategy mapping is mirrored in `apps/web/src/catalog.ts` and `apps/api/scripts/seed.ts` by recorded decision; keep both aligned. Define explicit TypeScript types in each app, keep their field names and codes aligned with `docs/requirements.md`, and avoid `any`. Do not add a dependency without an explicit recorded decision.

## Libraries

| Area | Choice |
| --- | --- |
| State management | Custom React hooks; no Context, reducer or external state library. |
| Validation | Hand-written helpers in `src/validation.ts`; no validation library. |
| Forms | Native controlled React forms; no form library. |
| UI | Semantic HTML and Tailwind 4 utility classes only; shared `@theme` tokens and `@utility` classes in `src/index.css`, class-based dark palette, no component library. |
| Localization | Typed EN/UA dictionaries in `src/i18n.ts` passed as `locale` props, plus shared `data/demo-titles.json` read by both apps' `src/demo-titles.ts`; no localization library. |
| Theme | `use-theme.ts` plus an early `index.html` script and a segmented sun/moon control in `SiteHeader.tsx`; system preference until an explicit localStorage choice exists. |
| Reason Frequency chart | Semantic ordered list with Tailwind bars; no chart library or SVG. |
| Authentication | `better-auth` with database-backed sessions, HttpOnly cookies, mandatory email verification and Resend REST delivery; no hand-written password hashing or session tokens. |
| Database access | `pg` with raw parameterized SQL; no ORM or query builder. |

Each choice is recorded in `decisions.md`.

## Decisions intentionally left open

All architecture choices previously listed here are now recorded in `decisions.md`. Questions explicitly deferred in `docs/requirements.md` remain deferred and are not designed in the MVP, including Your Growth dashboards.
