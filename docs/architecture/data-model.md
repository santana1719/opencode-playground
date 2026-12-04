# Data model

Procrastination Entries and Strategy Attempts share a record shape across guest, account and Demo Data modes, but each mode has a separate storage boundary.

## Stored entities

| Entity | Guest copy | Account copy | Demo Data copy | Notes |
| --- | --- | --- | --- | --- |
| `ProcrastinationEntry` | Browser localStorage | Neon PostgreSQL, scoped to the session user | Separate Neon tables | Fictional Demo Data is seeded from `data/seed.json` and is read-only through `GET /api/demo/entries`. |
| `StrategyAttempt` | Browser localStorage | Neon PostgreSQL, scoped to the session user | Separate Neon tables | At most one Strategy Attempt per Procrastination Entry. |

Procrastination Reasons and Strategies are predefined values, not stored entities. Guest records are not sent to the API during normal guest use. The only transfer to account storage is an explicit import. Account routes identify the owner from the authenticated session, not from a client-supplied `userId` or `ownerId`.

## `ProcrastinationEntry` table

| Field | Type | Required | Validation / rules |
| --- | --- | --- | --- |
| `id` | string (UUID) | Yes | Generated on import for Demo Data, locally for guest entries and by the API for account entries; unique. |
| `taskDescription` | string | Yes | Trimmed before storage; 1–500 characters. Corresponds to `taskDescription` in the seed. |
| `procrastinationReason` | Reason Code (string) | Yes | Must be one of the catalog values in `docs/requirements.md`. Seed display labels are converted to Reason Codes on import. |
| `recordedAt` | UTC timestamp (ISO 8601 string with milliseconds) | Yes | Personal entries: creation time, preserved on guest import. Demo Data: the seed's date-only `recordedOn` at `00:00:00.000Z`. |
| `ownerId` | Owner ID (string) | Yes | `public_demo` for Demo Data and guest entries; the authenticated user id for account entries. Account isolation comes from `user_id` checks, not this field alone. |

## `StrategyAttempt` table

| Field | Type | Required | Validation / rules |
| --- | --- | --- | --- |
| `id` | string (UUID) | Yes | Generated when the attempt is created; unique. |
| `entryId` | string (UUID) | Yes | References `ProcrastinationEntry.id`; at most one Strategy Attempt per entry. |
| `strategyCode` | Strategy Code (string) | Yes | Must be the Strategy mapped to the entry's Reason Code. Seed display labels are converted to Strategy Codes on import. |
| `feedback` | Strategy Feedback (`helped`, `partially_helped`, `not_helped`, or `null`) | No | `null` until evaluated; recorded once and never changed afterwards. |
| `feedbackRecordedAt` | UTC timestamp (ISO 8601 string with milliseconds) or `null` | No | Required when `feedback` is not `null`. Demo Data: the seed's date-only `feedbackRecordedOn` at `00:00:00.000Z`. `null` otherwise. |

## Relations and keys

- `ProcrastinationEntry.id` is the unique key for an entry.
- `StrategyAttempt.id` is the unique key for an attempt.
- `StrategyAttempt.entryId` references `ProcrastinationEntry.id` and is unique; an entry has zero or one attempt.
- Reason Codes and Strategy Codes are immutable identifiers; display labels may change only in the UI.
- Account-mode tables use `user_id` foreign keys and a composite `(user_id, entry_id)` foreign key on attempts; `ownerId` is informational and provides no isolation on its own.

### Deletion

- Deleting a guest entry removes the entry and its linked attempt from the guest store. Deleting an account entry removes its attempt through `ON DELETE CASCADE` and leaves guest records untouched.
- Strategy Feedback is stored on the attempt, not as a separate record. It cannot be edited once saved; deleting the attempt also removes its feedback. The authenticated API supports deleting an attempt independently of its entry.
- Deleting the Better Auth user cascades to that user's account entries and their attempts, as well as the user's database sessions and credential records. It does not remove browser guest data or Demo Data.

## Constraints

- `id` values are generated UUIDs and unique within their entity.
- `taskDescription` is trimmed before storage and must be 1–500 characters.
- `procrastinationReason` must be one of the catalog Reason Codes in `docs/requirements.md`; the UI never offers an out-of-catalog value.
- `strategyCode` must be the Strategy mapped to the entry's Reason Code.
- `feedback` is `helped`, `partially_helped`, `not_helped` or `null`; once recorded it cannot change.
- `feedbackRecordedAt` is required when `feedback` is not `null` and is `null` otherwise.
- `recordedAt` and non-null `feedbackRecordedAt` are UTC ISO 8601 strings with milliseconds.
- `ownerId` is `public_demo` for Demo Data and guest entries, and the authenticated user id for account entries.
- Seed display labels and date-only values are converted on import to stable codes and `00:00:00.000Z` timestamps.

## Storage edge behavior

- Guest mode only: if localStorage is unavailable or full, keep records in memory for the current session and show the storage warning. This fallback does not write to the API.
- If stored data is malformed or missing required fields, skip the invalid records, show the corrupted-data warning, and continue with the valid records. `storage.ts` applies the pure stored-record guards in `apps/web/src/validation.ts` on load; the exact rule set is recorded in `decisions.md`.

## Browser storage layout

- `unstuck.personalEntries.v1`: JSON array of personal `ProcrastinationEntry` records.
- `unstuck.strategyAttempts.v1`: JSON array of personal `StrategyAttempt` records, each referencing an entry in the first key.
- Both keys are read and written by `apps/web/src/storage.ts`; attempts are validated against the entries that survived loading, and at most one attempt per `entryId` is kept. See `decisions.md` for why the keys are separate.

## Database access

The account-mode repository and the read-only Demo Data API use `pg` with parameterized SQL. The separate seed command writes fictional Demo Data. `DATABASE_URL` comes from the environment.

## Explicit guest import

The signed-in dashboard shows the guest entry and attempt counts before confirmation. Once confirmed, it sends the guest snapshot to `POST /api/personal/import` and reloads the account data on success. Import never clears or changes browser originals.

The API validates the snapshot and copies records in one PostgreSQL transaction. It generates separate account UUIDs, maps each attempt to its account entry within the session user's records, and preserves imported timestamps and saved feedback. Invalid references or incompatible Strategy mappings fail the import without partial writes.

[`005_personal_guest_import.sql`](../../apps/api/db/005_personal_guest_import.sql) adds a nullable `guest_id` and a unique `(user_id, guest_id)` index to each account personal-data table. Repeated imports skip existing copies without overwriting them, and report imported and skipped counts separately for entries and attempts. An existing attempt on an account entry is not replaced. Deduplication tracks existing copies, so a deleted copy can be imported again if its guest original still exists.

## SQL schema (Neon Demo Data)

The schema is defined in the checked-in `apps/api/db/001_demo_entries.sql`, applied manually before `npm run db:seed` (see `decisions.md`). Timestamps are `TIMESTAMPTZ(3)` instants; `pg` returns `Date` objects, and the repository converts them with `toISOString()` to the ISO 8601 strings with milliseconds used by the API and the in-memory fake. The seed importer converts date-only values to `YYYY-MM-DDT00:00:00.000Z` before insert. The repository and seed import map these snake_case columns to the camelCase entity fields above.

`demo_procrastination_entries`

| Column | SQL type | Notes |
| --- | --- | --- |
| `id` | `UUID PRIMARY KEY` | Generated on import; unchanged by reseeding. |
| `seed_key` | `TEXT NOT NULL UNIQUE` | Seed identity for idempotent import: copied from the immutable `seedKey` field in `data/seed.json`; import metadata only, not part of the API entity. |
| `task_description` | `TEXT NOT NULL` | Maps to `taskDescription`; trimmed and 1–500 characters on import. |
| `procrastination_reason` | `TEXT NOT NULL` | Maps to `procrastinationReason`; Reason Code from the catalog. |
| `recorded_at` | `TIMESTAMPTZ(3) NOT NULL` | Maps to `recordedAt`; read as `Date` then converted to an ISO 8601 string with milliseconds by the repository. |
| `owner_id` | `TEXT NOT NULL` | Maps to `ownerId`; `public_demo`, enforced by a database check. |

`demo_strategy_attempts`

| Column | SQL type | Notes |
| --- | --- | --- |
| `id` | `UUID PRIMARY KEY` | Generated when the attempt is created. |
| `entry_id` | `UUID NOT NULL UNIQUE` | Maps to `entryId`; foreign key to `demo_procrastination_entries(id)`, enforcing one attempt per entry. |
| `strategy_code` | `TEXT NOT NULL` | Maps to `strategyCode`; Strategy Code mapped from the entry's Reason Code. |
| `feedback` | `TEXT NULL` | Maps to `feedback`; `helped`, `partially_helped`, `not_helped` or `NULL`, enforced by a database check. |
| `feedback_recorded_at` | `TIMESTAMPTZ(3) NULL` | Maps to `feedbackRecordedAt`; read as `Date` then converted to an ISO 8601 string with milliseconds by the repository; non-null exactly when `feedback` is non-null, enforced by a database check. |

## SQL schema (Better Auth identity, Phase 1)

`apps/api/db/002_auth.sql` is generated from `apps/api/src/auth-config.ts` and applied manually. It is additive: no Demo Data table, column, fixture or seed behavior changes. Better Auth owns these tables; do not hand-edit their columns. Sessions are database-backed, so they survive Render restarts. Account-mode personal tables are added by the next two migrations.

| Table | Key columns and constraints | Purpose |
| --- | --- | --- |
| `user` | `id TEXT PRIMARY KEY`, `email TEXT NOT NULL UNIQUE`, `name TEXT NOT NULL`, `emailVerified BOOLEAN NOT NULL`, `image TEXT NULL`, `createdAt`/`updatedAt TIMESTAMPTZ NOT NULL` | User Account identity. Mandatory verification is enforced in Better Auth options; personal data is not stored here. |
| `session` | `id TEXT PRIMARY KEY`, `token TEXT NOT NULL UNIQUE`, `userId TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE`, `expiresAt TIMESTAMPTZ NOT NULL`, `ipAddress`/`userAgent TEXT NULL`, index on `userId` | Opaque database-backed session for HttpOnly cookies; seven-day expiry with one-day sliding renewal. |
| `account` | `id TEXT PRIMARY KEY`, `accountId`/`providerId TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE`, token/scope columns NULL, index on `userId` | Better Auth account records; email/password credentials are stored as a hashed password here by Better Auth. |
| `verification` | `id TEXT PRIMARY KEY`, `identifier TEXT NOT NULL`, `value TEXT NOT NULL`, `expiresAt TIMESTAMPTZ NOT NULL`, index on `identifier` | Verification and reset tokens used by mandatory email verification, password reset and account deletion. |
| `rateLimit` | `id TEXT PRIMARY KEY`, `key TEXT NOT NULL UNIQUE`, `count INTEGER NOT NULL`, `lastRequest BIGINT NOT NULL` | Database-backed rate limiting; stricter rules apply to sign-up, sign-in and password-reset requests. |

## SQL schema (account-mode personal data)

`apps/api/db/003_personal_entries.sql` and `004_personal_strategy_attempts_and_feedback.sql` are additive and applied manually after `002_auth.sql`. They are used only by authenticated `/api/personal/*` routes; guest mode keeps its browser keys unchanged. `pg` returns `Date` values for the `TIMESTAMPTZ(3)` columns and the repository converts them to ISO strings with milliseconds.

| Table | Key columns and constraints | Purpose |
| --- | --- | --- |
| `personal_procrastination_entries` | `id UUID PRIMARY KEY`, `user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE`, `task_description TEXT NOT NULL` (trimmed 1–500), `procrastination_reason TEXT NOT NULL` (catalog check), `recorded_at TIMESTAMPTZ(3) NOT NULL`, `owner_id TEXT NOT NULL CHECK (owner_id = user_id)`, unique `(user_id, id)`, index on `(user_id, recorded_at DESC, id ASC)` | One account-mode personal entry; every query filters by `user_id`. |
| `personal_strategy_attempts` | `id UUID PRIMARY KEY`, `user_id TEXT NOT NULL`, `entry_id UUID NOT NULL UNIQUE`, `strategy_code TEXT NOT NULL` (catalog check), `feedback TEXT` and `feedback_recorded_at TIMESTAMPTZ(3)` with an all-or-null pair check, composite FK `(user_id, entry_id)` to `personal_procrastination_entries(user_id, id) ON DELETE CASCADE`, index on `(user_id, entry_id)` | At most one mapped Strategy Attempt per owned entry; one-time Strategy Feedback. The composite FK prevents attaching an attempt to another user's entry. |
