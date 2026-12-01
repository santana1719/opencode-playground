-- Apply manually after 004. Native account records have no guest identifier.
ALTER TABLE personal_procrastination_entries ADD COLUMN IF NOT EXISTS guest_id UUID;
ALTER TABLE personal_strategy_attempts ADD COLUMN IF NOT EXISTS guest_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS personal_entries_user_guest_uidx
  ON personal_procrastination_entries (user_id, guest_id);
CREATE UNIQUE INDEX IF NOT EXISTS personal_attempts_user_guest_uidx
  ON personal_strategy_attempts (user_id, guest_id);
