# Frontend

## Frontend (`apps/web`)

- `src/main.tsx` renders `src/App.tsx`, the single-page dashboard.
- `src/api.ts` contains the functions that call the backend.
- Styling uses Tailwind 4 utility classes. `src/index.css` imports Tailwind, defines the shared `@theme` tokens (`brand`, `canvas`, `ink`, panel shadows) and `@utility` classes (`panel`, `panel-tint`, `primary-button`, `secondary-button`, `form-field`, `field-error`), and overrides those tokens under `.dark` for the navy/graphite palette with violet accents. Dark `brand-200/300` are light accent text, `brand-400/500` are visible accents/borders, and muted `slate-400/500` are brightened for AA contrast; the `::selection` and focus-ring colors are rebalanced too. The `dark` variant is class-based; `index.html` applies the saved/system theme before first paint. No component library or new dependency is used.
- `src/i18n.ts` holds the typed English and Ukrainian dictionaries. `App.tsx` passes the selected `Locale` to sections; user-entered content, codes, IDs and stored values are never translated.
- `src/demo-titles.ts` resolves Ukrainian translations of the 14 fictional Demo Data titles from the shared `data/demo-titles.json`. `DemoDataSection.tsx` translates only Demo Data titles; English always shows the API text, and unknown titles fall back to that text.
- `src/format.ts` formats stored ISO timestamps for the selected locale in UTC; `<time dateTime={iso}>` keeps the exact stored value in the markup.

## Folder structure

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Responsive page layout, compact hero, and composition of the three sections plus header controls. No storage implementation. |
| `src/components/SiteHeader.tsx` | Brand, accessible EN/UA language switcher and segmented sun/moon theme control. |
| `src/components/EntryForm.tsx` | Task Description input and Procrastination Reason selection. |
| `src/components/EntryCard.tsx` | One personal Procrastination Entry: its Strategy Suggestion display text, Strategy Feedback controls, and the saved feedback label and recorded date once feedback is stored. Feedback label styling is derived from selected/read-only state so each state has a distinct border, background, text and cursor. |
| `src/components/MyEntriesSection.tsx` | The interactive `My entries` section and its empty state. |
| `src/components/DemoDataSection.tsx` | The read-only `Demo Data` section, including Explorer controls, loading, error, empty and no-results states. |
| `src/components/DemoDataExplorerControls.tsx` | Labelled search, Reason Code filter, sort control and clear-filters action for Demo Data only. |
| `src/components/BasicInsights.tsx` | Reason Frequency from personal entries only. |
| `src/catalog.ts` | Predefined Reason Codes, Strategy Codes and the Reason→Strategy mapping from `docs/requirements.md` §6.5; display labels come from `i18n.ts` and catalog order drives Basic Insights ordering. |
| `src/i18n.ts` | Typed `Dictionary` interface, complete EN/UA dictionaries, `translate(locale)` and warning lookup. |
| `src/demo-titles.ts` | Resolver over the shared `data/demo-titles.json`, with `seedKey`/canonical-title lookup and safe fallback. |
| `src/validation.ts` | Pure validation helpers for form values and stored records, using the exact English messages from `docs/requirements.md` by default and translated messages when a locale is passed. |
| `src/types.ts` | Explicit TypeScript types shared across components and helpers, including `Locale`, `Theme` and `WarningKey`. |
| `src/api.ts` | Fetch functions for backend calls; `fetchDemoEntries` builds URLs from an allowlist of Demo Data query parameters only. |
| `src/format.ts` | Display-only `formatDate`/`formatDateTime` helpers using the selected locale and UTC. |
| `src/storage.ts` | Browser storage access and the in-memory fallback. |
| `src/use-personal-data.ts` | Personal entries, Strategy Attempts, storage warning keys and the handlers that change them. |
| `src/use-demo-data.ts` | Demo Data entries, Explorer query state, clear-filters action and loading/error state, using the fetch functions in `api.ts`. |
| `src/use-locale.ts` | Selected UI language, default English and `unstuck.locale.v1` persistence. |
| `src/use-theme.ts` | Light/dark preference, system fallback and `unstuck.theme.v1` persistence. |

Do not add `features/` folders, a router, Context, a reducer, an external state-management library or a component library in the MVP. `App.tsx` calls both hooks and passes values and handlers to components as props.

## State and data flow

- Personal entry cards require explicit confirmation before deletion. Guest deletion updates the browser snapshot and removes linked attempts; a failed entry-key write leaves both records intact. Account deletion uses the existing session-scoped DELETE endpoint and updates the dashboard only after success.

- The signed-in `GuestImportPanel` reads the validated guest snapshot from `usePersonalData`. Only explicit confirmation sends entries and attempts to `/api/personal/import`. Success shows the server's counts and reloads the account dashboard; neither success nor failure changes guest storage. Demo Data is independent.

- `use-personal-data.ts` loads personal `ProcrastinationEntry` and `StrategyAttempt` records from `storage.ts` and exposes handlers that create an entry, add a Strategy Attempt and record Strategy Feedback.
- `use-demo-data.ts` owns the Demo Data Explorer query (`q`, `reason`, `sort`), adds the active `locale` only for `title_az`, aborts stale requests and exposes entries plus loading and error state. No retry action is added in the MVP.
- `App.tsx` does not implement storage or fetching; it passes hook results to section components. Personal entries, the form and `Basic Insights` do not depend on the Demo Data request.
- `use-locale.ts` and `use-theme.ts` own the two UI preferences. `App.tsx` passes `locale` to sections; `SiteHeader.tsx` receives the preference handlers and exposes accessible EN/UA buttons plus a labelled segmented sun/moon theme control with `aria-pressed` state. Preferences use their own localStorage keys and never touch personal-data keys.

## Frontend rules

- The frontend uses relative URLs such as `fetch('/api/version')` and `fetch('/api/demo/entries')`; all backend calls go through `/api/...`.
- Validate on submit with `validation.ts`: trim the Task Description, check the 1–500 limit, require a catalog Reason Code and require a Strategy Feedback value before saving it. Show the exact messages from `docs/requirements.md` and keep the form usable after an error.
- Use native controlled forms: `EntryForm.tsx` keeps Task Description, Reason Code and error messages in `useState`; `EntryCard.tsx` keeps the selected Strategy Feedback in `useState` and disables the controls once feedback is recorded. Do not add a form library. `EntryCard.tsx` shows the mapped Strategy display text when an attempt exists, and shows the saved feedback label and recorded date once feedback is recorded; before evaluation it shows neither saved feedback nor a feedback date.
- Personal `ProcrastinationEntry` and `StrategyAttempt` records live only in browser storage. If storage is unavailable or full, keep them in memory for the current session, show the warning defined in `docs/requirements.md` only once, and send nothing to the API.
- On load, `storage.ts` calls the pure guards in `validation.ts`: a stored record is used only if its types, UUIDs, catalog codes, mapped Strategy Code, feedback values/dates, unique ids and entry references satisfy the rules in `data-model.md` and `decisions.md`. Skip invalid records and duplicate ids/orphans, show the exact corrupted-data warning, and continue with valid records; see `decisions.md` for the full rule set.
- `Demo Data` is fictional, read-only and shown in a separate section from `My entries`. The Explorer controls change only the Demo Data request; entry creation, Strategy Attempts and Strategy Feedback remain in `My entries`. Translate only Demo Data titles through `demo-titles.ts`; never translate user-written personal entry titles. Display dates with `src/format.ts` and a `<time>` element; stored timestamps remain ISO 8601 UTC strings.
- `fetchDemoEntries` sends only trimmed `q`, a catalog `reason`, a non-default `sort` and `locale` for `title_az`. A request with no active filters still calls exactly `/api/demo/entries`. The UI renders the API's result order and does not filter or sort Demo Data locally. Never put personal entries, Strategy Attempts, Strategy Feedback or Basic Insights data in a request URL or body.
- `Basic Insights` shows Reason Frequency from personal entries only; Demo Data is never counted. Render it as a semantic ordered list with the Procrastination Reason display label, the count and a proportional Tailwind bar, ordered by count descending then catalog order. Show the exact empty message from `docs/requirements.md` when there are no personal entries.
- Handle loading, error, unfiltered-empty, filtered no-results and clear-filters states for Demo Data without making personal entries, the form or `Basic Insights` depend on that request; use the exact strings in `docs/requirements.md`.
- Import the shared `data/demo-titles.json` with `resolveJsonModule` and Vite's native JSON support. The import stays inside the npm workspace root, so development, Vitest and the production bundle all use the same checked-in file.
- Use function components and hooks, semantic HTML and Tailwind utility classes only; do not add a headless or full component library. Label form fields and header controls, keep controls keyboard-usable, design for small screens first with `sm:`/`md:` breakpoints, and verify the layout at 360 × 640 and 1280 × 800 with no horizontal scrolling at either viewport.
- Keep every user-facing string in both dictionaries. English is the default and must keep the exact §6.4 strings; Ukrainian changes only visible text. `validation.ts` accepts an optional locale, catalog label helpers accept an optional locale, and `format.ts` changes only the readable label while `<time dateTime>` keeps the ISO timestamp.
- Add `dark:` variants or use the shared token-backed utilities for every new surface (cards, fields, badges, charts, skeletons, errors). The saved theme wins over the system preference; `index.html` applies the same rule before paint.
- Keep fetch functions in `src/api.ts` and give responses explicit TypeScript types.
- Create new files under `src/components/` only for the UI concerns above or when a component is reused or a file becomes hard to read.
