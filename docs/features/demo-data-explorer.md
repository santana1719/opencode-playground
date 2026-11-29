# Demo Data Explorer

> **Status:** implemented — Story 5 is available in the read-only `Demo Data` section; this document remains the feature record

## 1. Feature Overview

Demo Data Explorer extends the existing `Demo Data` section so a User can explore fictional Demo Data through server-side search, Procrastination Reason filtering, and sorting.

The feature applies only to fictional Demo Data loaded from Neon through the read-only Demo Data API. It must not send personal Procrastination Entries, Strategy Attempts, Strategy Feedback, or Basic Insights data to any API or database.

## 2. User Story

5. **Explore Demo Data:** As a user, I want to search, filter, and sort fictional Demo Data, so that I can explore example procrastination patterns without affecting my personal entries.

## 3. Scope

### In scope

- Search Demo Data by Task Description only, case-insensitively.
- Make search work sensibly in EN and UA by matching the stored English Task Description and the known Ukrainian Demo Data title for the same canonical Demo Data entry.
- Filter Demo Data by Procrastination Reason using a Reason Code from the predefined catalog.
- Sort Demo Data by:
  - `newest` — `recordedAt` descending, then catalog order, then `id` ascending (default)
  - `oldest` — `recordedAt` ascending, then catalog order, then `id` ascending
  - `title_az` — visible Task Description A–Z in the active locale, then `recordedAt` descending, then `id` ascending
- Extend `GET /api/demo/entries` with validated optional query parameters.
- Preserve compatibility: a request with no query parameters returns the same response shape and default order as before this feature.
- Return all matching entries; no pagination.
- Show localized loading, error, no-results, and clear-filters states in the Demo Data section.
- Return HTTP 400 for invalid query parameters.

### Out of scope

- Searching personal `My entries`.
- Searching Strategy, Strategy Feedback, Reason display text, or any field other than Task Description.
- Filtering by Strategy, Strategy Feedback, or attempt presence.
- Pagination, infinite scroll, saved searches, or advanced analytics.
- Sending personal data to the server.
- Changing Stories 1–4, Basic Insights calculations, EN/UA localization behavior, dark mode behavior, or Demo Data read-only status.

## 4. Acceptance Criteria

- **Default compatibility.** Given the existing Demo Data fixture, when the client requests `GET /api/demo/entries` with no query parameters, then the response is `200 { "entries": [ ... ] }` with the same entry shape as before and entries ordered by `recordedAt` descending, then catalog order, then `id` ascending.
- **Search by description.** Given the Demo Data fixture, when the client requests `GET /api/demo/entries?q=exam`, then the response contains only Demo Data entries whose English `taskDescription` or known Ukrainian Demo Data title contains `exam`, case-insensitively.
- **Ukrainian search.** Given the Demo Data fixture, when the client requests `GET /api/demo/entries?q=іспиту`, then the response contains the matching Demo Data entry whose Ukrainian Demo Data title includes that text, even though the stored `taskDescription` is English.
- **Reason filter.** Given the Demo Data fixture, when the client requests `GET /api/demo/entries?reason=fear_of_failure`, then the response contains only entries with `procrastinationReason: "fear_of_failure"`.
- **Sorting.** Given matching Demo Data entries, when the client requests `sort=oldest`, then entries are ordered by `recordedAt` ascending, then catalog order, then `id` ascending. When the client requests `sort=title_az&locale=ua`, then entries are ordered by Ukrainian visible title A–Z, then `recordedAt` descending, then `id` ascending. When `sort` is omitted or `newest`, newest-first order is used.
- **Combined query.** Given the Demo Data fixture, when the client requests `GET /api/demo/entries?q=start&reason=not_knowing_where_to_start&sort=oldest`, then only matching Demo Data entries are returned in oldest-first order.
- **No results.** Given a query that matches no Demo Data entries, when the Demo Data section receives a successful empty result, then it shows the localized no-results message and a clear-filters control; `My entries`, the entry form, and `Basic Insights` remain usable.
- **Invalid parameters.** Given a request with an unsupported `reason`, unsupported `sort`, unsupported `locale` for `title_az` collation, or malformed query parameter shape, when the client requests `GET /api/demo/entries`, then the API returns `400` with a JSON error and the Demo Data section shows the localized error state without affecting personal browser data.
- **Privacy.** Given personal entries, Strategy Attempts, and Strategy Feedback in browser storage, when the user searches, filters, sorts, or clears Demo Data Explorer controls, then no personal data is included in API requests and `Basic Insights` continues to use personal entries only.

## 5. API Behavior

`GET /api/demo/entries` accepts optional query parameters:

| Parameter | Type | Required | Rules |
| --- | --- | --- | --- |
| `q` | string | No | Trimmed; empty after trim means no search filter; case-insensitive match against English `taskDescription` and known Ukrainian Demo Data title for canonical Demo Data entries. |
| `reason` | Reason Code | No | Must be one of the predefined Reason Codes. |
| `sort` | enum | No | `newest` (default), `oldest`, or `title_az`. |
| `locale` | enum | No | `en` or `ua`; used only for `title_az` collation. Ignored for other sorts. |

Validation:

- Unknown parameter names are ignored for backward compatibility unless they create an invalid state; invalid values for supported parameters return `400`.
- Unsupported `reason`, `sort`, or `locale` values return `400`.
- Duplicate single-value parameters return `400`.

Response:

- `200 { "entries": [ ... ] }` with the existing entry shape.
- `400 { "error": { "code": "INVALID_DEMO_DATA_QUERY", "message": "Invalid Demo Data query." } }`
- `500 { "error": { "code": "DEMO_DATA_UNAVAILABLE", "message": "Could not load Demo Data." } }`

## 6. UX and Localization

- The Demo Data Explorer controls appear in the `Demo Data` section only.
- Controls are keyboard accessible, labelled, and usable in EN/UA and dark mode.
- Loading, error, no-results, and clear-filters text must be localized in EN/UA.
- The clear-filters action resets search, reason filter, and sort to their defaults and reloads the default Demo Data result.
- Demo Data remains read-only; no controls are added to `My entries`.

## 7. Risks and Notes

- **Bilingual search implementation:** Demo Data titles are stored in English in Neon; Ukrainian titles currently exist in frontend `demo-titles.ts`. The server needs a stable, reviewable way to match Ukrainian search terms without changing the read-only/public nature of Demo Data. The implementation plan should choose and record the simplest approach.
- **Title sort in active locale:** `title_az` must reflect the visible title in the active locale. The API contract includes `locale` so server sorting can be deterministic and testable.
- **Privacy regression risk:** Tests must assert that explorer requests contain only Demo Data query params and never personal entry payloads.

## 8. Out of Scope / Deferred

- Your Growth remains planned and unchanged.
- Full-text search infrastructure, pagination, and saved filters are deferred.