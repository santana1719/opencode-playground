import type { ReasonCode, StrategyCode, StrategyFeedback } from './demo-entries.ts';

export type RecordedFeedback = Exclude<StrategyFeedback, null>;

export interface PersonalEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: ReasonCode;
  recordedAt: string;
  ownerId: string;
}

export interface PersonalAttempt {
  id: string;
  entryId: string;
  strategyCode: StrategyCode;
  feedback: RecordedFeedback | null;
  feedbackRecordedAt: string | null;
}

export interface PersonalData {
  entries: PersonalEntry[];
  attempts: PersonalAttempt[];
}

export interface GuestImport {
  entries: Omit<PersonalEntry, 'ownerId'>[];
  attempts: PersonalAttempt[];
}

export interface ImportResult {
  entries: { imported: number; skipped: number };
  attempts: { imported: number; skipped: number };
}

export interface PersonalDataRepository {
  importGuestData(userId: string, data: GuestImport): Promise<ImportResult>;
  findAll(userId: string): Promise<PersonalData>;
  insertEntry(userId: string, entry: PersonalEntry): Promise<void>;
  findEntry(userId: string, entryId: string): Promise<PersonalEntry | null>;
  updateEntry(
    userId: string,
    entryId: string,
    taskDescription: string,
  ): Promise<PersonalEntry | null>;
  deleteEntry(userId: string, entryId: string): Promise<boolean>;
  insertAttempt(userId: string, attempt: PersonalAttempt): Promise<boolean>;
  findAttempt(userId: string, attemptId: string): Promise<PersonalAttempt | null>;
  findAttemptForEntry(userId: string, entryId: string): Promise<PersonalAttempt | null>;
  updateFeedback(
    userId: string,
    attemptId: string,
    feedback: RecordedFeedback,
    feedbackRecordedAt: string,
  ): Promise<PersonalAttempt | null>;
  deleteAttempt(userId: string, attemptId: string): Promise<boolean>;
}
