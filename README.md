# UNSTUCK

UNSTUCK is a self-reflection app for getting started on tasks you’ve been putting off. It helps you notice what gets in the way and try a small first step, without tracking task completion or making diagnoses.

**Live Demo:** [https://unstuck-app.online](https://unstuck-app.online)

![UNSTUCK home dashboard](screenshots/home.png)

## What you can do

- **Record a Procrastination Entry.** Describe a task you’re postponing and choose a possible Procrastination Reason.
- **Try a Strategy Suggestion.** Get a practical first step based on the selected reason, then record whether it helped, partially helped, or did not help.
- **Spot recurring reasons.** Basic Insights shows Reason Frequency for your entries only.
- **Explore Demo Data.** Search, filter, and sort fictional examples without changing your entries or insights.
- **Use UNSTUCK in English or Ukrainian**, in light or dark mode.

### Guest and account modes

No account is required. In guest mode, entries and Strategy Attempts stay in your browser. If you create an account and verify your email, your signed-in records are stored separately in PostgreSQL and are available when you sign in on another device.

After signing in, you can explicitly copy guest records from the current browser to your account. Import skips duplicates and leaves the browser originals in place. Demo Data is read-only and separate from both guest and account records.

## Screenshots

**My entries** — Record a postponed task and choose a possible Procrastination Reason.

![UNSTUCK My entries view](screenshots/entries.png)

**Strategy Suggestions** — Try a practical first step and record whether it helped.

![UNSTUCK Strategy Suggestion and Strategy Feedback](screenshots/strategies.png)

**Basic Insights** — See which reasons recur most often in your personal entries.

![UNSTUCK Basic Insights showing Reason Frequency](screenshots/insights.png)

## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | Neon PostgreSQL, accessed with `pg` |
| Authentication & Email | Better Auth, Resend |
| Testing | Vitest, React Testing Library, Supertest, Playwright |
| Deployment | Render; one Express service for the frontend and API |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        Web["React + TypeScript frontend"]
        Local["localStorage: guest entries and attempts"]
        Web <-->|Guest mode| Local
    end
    subgraph Render["Render: single Express service"]
        Static["Built frontend assets"]
        API["Express API + Better Auth"]
    end
    Static -->|Serves frontend| Web
    Web <-->|Same-origin API requests| API
    API <--> DB["Neon PostgreSQL: identity, sessions, account data, Demo Data"]
    API --> Email["Resend: verification and password reset emails"]
```

Better Auth verifies email addresses and manages database-backed sessions using HttpOnly cookies. The API scopes signed-in requests to the session user. Guest records stay in the browser unless the user confirms an import; that copy is made in one transaction.

See the [architecture overview](docs/architecture/README.md) for data boundaries, request flow, and implementation details.

## Development Approach

UNSTUCK was built on top of the [OpenCode Playground](https://github.com/alexander-ignatow/opencode-playground) starter repository using AI-assisted development with OpenCode agents.

AI agents assisted with code implementation, debugging, and testing, while the project's concept, feature requirements, technical decisions, and deployment process were guided and reviewed by the project maintainer.

## Run locally

Requires Git, Node.js **22.18+**, and npm.

```bash
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` requests to Express on port 3001.

To use Demo Data and account features locally, copy [`.env.example`](.env.example) to `.env`. Configure `DATABASE_URL` for a development database and the Better Auth and Resend settings for email verification. Set `BETTER_AUTH_URL` to `http://localhost:5173` for the default dev setup. Never commit `.env`.

Apply the SQL migrations in [`apps/api/db/`](apps/api/db/) in numerical order (`001`–`005`), then run `npm run db:seed` to load the fictional examples. Migrations are not applied on startup. See the [development guide](docs/development.md) for configuration details.

## Verify and build

```bash
npm run verify            # lint, typecheck, unit tests, and production build
npm run test:e2e:install  # install Chromium for Playwright
npm run test:e2e          # run end-to-end tests
```

After `npm run build`, `npm start` serves both the frontend and API from Express on a single origin.

## Project structure

| Path | Purpose |
| --- | --- |
| [`apps/web/`](apps/web/) | React, TypeScript, Vite, and Tailwind CSS frontend |
| [`apps/api/`](apps/api/) | Express API, Better Auth, and PostgreSQL repositories |
| [`data/`](data/) | Fictional Demo Data fixtures and translated titles |
| [`e2e/`](e2e/) | Playwright end-to-end tests |
| [`docs/`](docs/) | [Product requirements](docs/requirements.md), [architecture](docs/architecture/README.md), and [glossary](docs/glossary.md) |
