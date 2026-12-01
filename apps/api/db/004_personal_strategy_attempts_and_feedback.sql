-- Additive Phase 2A schema for one Strategy Attempt per personal entry and its
-- one-time Strategy Feedback. Apply manually after 003_personal_entries.sql.

CREATE TABLE IF NOT EXISTS personal_strategy_attempts (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  entry_id UUID NOT NULL UNIQUE,
  strategy_code TEXT NOT NULL CHECK (
    strategy_code IN (
      'break_into_five_minute_step',
      'write_imperfect_first_draft',
      'commit_to_two_minutes',
      'write_down_first_concrete_action',
      'take_short_restorative_break'
    )
  ),
  feedback TEXT CHECK (feedback IN ('helped', 'partially_helped', 'not_helped')),
  feedback_recorded_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT personal_attempts_user_entry_fk
    FOREIGN KEY (user_id, entry_id)
    REFERENCES personal_procrastination_entries (user_id, id)
    ON DELETE CASCADE,
  CONSTRAINT personal_attempts_feedback_pair_check CHECK (
    (feedback IS NULL AND feedback_recorded_at IS NULL)
    OR (feedback IS NOT NULL AND feedback_recorded_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS personal_attempts_user_entry_idx
  ON personal_strategy_attempts (user_id, entry_id);
