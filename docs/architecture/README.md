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

The React dashboard supports guest and signed-in modes, with an account UI for email/password registration, sign-in, verification and password recovery. In either mode, a Procrastination Entry can have one Strategy Attempt with one saved evaluation, and `Basic Insights` counts only the entries in the active mode. The read-only `Demo Data Explorer` searches, filters and sorts fictional examples independently. The UI supports English and Ukrainian, translated Demo Data titles, and persisted light/dark preferences.

| Part | Location | Technology |
| --- | --- | --- |
| Frontend | `apps/web` | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Backend | `apps/api` | Node.js, Express 5 and TypeScript; routes and repositories separate HTTP handling from data access |
| Authentication | `/api/auth/*` | Better Auth mounted in Express; mandatory email verification, database-backed sessions, HttpOnly cookies and rate limiting |
| Database | Neon PostgreSQL | Separate tables for Better Auth, account-mode personal data and fictional Demo Data |
| Transactional email | Resend | Email verification and password-reset delivery from Better Auth callbacks |
| Production hosting | Render | One Express service serves the built frontend and API on one origin |
| Unit tests | `apps/*/src/**/*.test.ts(x)` | Vitest, React Testing Library, Supertest |
| End-to-end tests | `e2e/` | Playwright |
| Workspace | root `package.json` | npm workspaces |

## How the applications communicate

```
Browser ──► Vite dev server (localhost:5173) ──/api/*──► Express (localhost:3001)
```

- The frontend uses relative URLs: `/api/auth/*` for authentication, `/api/personal/*` for account records, and `GET /api/demo/entries` for the read-only Demo Data Explorer. Account requests use the same-origin session cookie.
- In development, the Vite proxy (`apps/web/vite.config.ts`) forwards every `/api/*` request to Express. The browser sees a single origin, so no CORS setup is needed.
- Ports can be changed with the `API_PORT` and `WEB_PORT` environment variables.
- In production, `npm run build` compiles both apps. On Render, `npm start` runs a single Express service that serves `apps/web/dist` and handles `/api/*` on the same origin. No Vite server or CORS setup is needed in production.

## Tests

- Unit tests live beside code in `apps/*/src/**/*.test.ts(x)`: Supertest for API routes and React Testing Library with mocked `fetch` for UI.
- Backend tests cover authentication, account isolation and guest import, including replay and rollback. Playwright covers the core entry and feedback flows, Basic Insights, Demo Data Explorer privacy, localization, theme and responsive layout.

## Cross-cutting rules

- **Personal data boundary:** Guest entries and attempts stay in browser localStorage unless the user confirms a copy via `POST /api/personal/import`. The import skips duplicates and preserves the browser originals. Account-mode queries are scoped to the session user, and state-changing personal routes check the request origin. Demo Data never reads personal records. See the [data model](data-model.md) for storage and deletion behavior.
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
| Application data access | `pg` with parameterized SQL for account personal data and Demo Data. |

Each choice is recorded in `decisions.md`.

## Decisions intentionally left open

All architecture choices previously listed here are now recorded in `decisions.md`. Questions explicitly deferred in `docs/requirements.md` remain deferred and are not designed in the MVP, including Your Growth dashboards.
