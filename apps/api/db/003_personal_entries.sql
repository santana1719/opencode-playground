-- Additive Phase 2A schema for authenticated personal Procrastination Entries.
-- Apply manually after 002_auth.sql. Never applied on startup or in tests.

CREATE TABLE IF NOT EXISTS personal_procrastination_entries (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  task_description TEXT NOT NULL CHECK (char_length(btrim(task_description)) BETWEEN 1 AND 500),
  procrastination_reason TEXT NOT NULL CHECK (
    procrastination_reason IN (
      'feeling_overwhelmed',
      'fear_of_failure',
      'low_motivation',
      'not_knowing_where_to_start',
      'tiredness'
    )
  ),
  recorded_at TIMESTAMPTZ(3) NOT NULL,
  owner_id TEXT NOT NULL CHECK (owner_id = user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT personal_entries_user_id_id_key UNIQUE (user_id, id)
);

CREATE INDEX IF NOT EXISTS personal_entries_user_recorded_idx
  ON personal_procrastination_entries (user_id, recorded_at DESC, id ASC);
