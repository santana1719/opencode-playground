-- Demo Data schema (fictional records only). Apply manually before `npm run db:seed`.
-- Timestamps are TIMESTAMPTZ(3); the repository converts them with toISOString().

CREATE TABLE IF NOT EXISTS demo_procrastination_entries (
  id UUID PRIMARY KEY,
  seed_key TEXT NOT NULL UNIQUE,
  task_description TEXT NOT NULL CHECK (length(btrim(task_description)) BETWEEN 1 AND 500),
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
  owner_id TEXT NOT NULL DEFAULT 'public_demo' CHECK (owner_id = 'public_demo')
);

CREATE TABLE IF NOT EXISTS demo_strategy_attempts (
  id UUID PRIMARY KEY,
  entry_id UUID NOT NULL UNIQUE REFERENCES demo_procrastination_entries(id) ON DELETE CASCADE,
  strategy_code TEXT NOT NULL CHECK (
    strategy_code IN (
      'break_into_five_minute_step',
      'write_imperfect_first_draft',
      'commit_to_two_minutes',
      'write_down_first_concrete_action',
      'take_short_restorative_break'
    )
  ),
  feedback TEXT NULL CHECK (feedback IN ('helped', 'partially_helped', 'not_helped')),
  feedback_recorded_at TIMESTAMPTZ(3) NULL,
  CHECK ((feedback IS NULL) = (feedback_recorded_at IS NULL))
);
