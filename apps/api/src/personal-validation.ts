import { isReasonCode, strategyByReason } from './catalog.ts';
import { HttpError, ValidationError } from './http-error.ts';
import type { ReasonCode } from './types/demo-entries.ts';
import type { GuestImport, RecordedFeedback } from './types/personal-entries.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MAX_GUEST_IMPORT_RECORDS_PER_TYPE = 100;

export function requireBody(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ValidationError('Invalid request body.');
  }
  return value as Record<string, unknown>;
}

export function validateTaskDescription(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ValidationError('Enter a task description.');
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    throw new ValidationError('Enter a task description.');
  }
  if (trimmed.length > 500) {
    throw new ValidationError('Task description must be 500 characters or fewer.');
  }
  return trimmed;
}

export function validateReasonCode(value: unknown): ReasonCode {
  if (!isReasonCode(value)) {
    throw new ValidationError('Choose a procrastination reason.');
  }
  return value;
}

export function validateFeedback(value: unknown): RecordedFeedback {
  if (value !== 'helped' && value !== 'partially_helped' && value !== 'not_helped') {
    throw new ValidationError('Choose whether the strategy helped.');
  }
  return value;
}

export function validateUuid(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new ValidationError(`Invalid ${label} id.`);
  }
  return value;
}

export interface EntryPatch {
  taskDescription?: string;
  procrastinationReason?: ReasonCode;
}

export function validateEntryPatch(value: unknown): EntryPatch {
  const body = requireBody(value);
  const patch: EntryPatch = {};

  if (Object.hasOwn(body, 'taskDescription')) {
    patch.taskDescription = validateTaskDescription(body.taskDescription);
  }
  if (Object.hasOwn(body, 'procrastinationReason')) {
    patch.procrastinationReason = validateReasonCode(body.procrastinationReason);
  }
  if (patch.taskDescription === undefined && patch.procrastinationReason === undefined) {
    throw new ValidationError('Provide a task description or a procrastination reason.');
  }
  return patch;
}

function guestId(value: unknown, label: string): string {
  // The browser's stored-record guard accepts UUID versions 1–8.
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new ValidationError(`Invalid guest ${label} id.`);
  }
  return value.toLowerCase();
}

function guestTimestamp(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    || value.startsWith('0000-') || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new ValidationError('Invalid guest timestamp.');
  }
  return value;
}

export function validateGuestImport(value: unknown): GuestImport {
  const body = requireBody(value);
  if (!Array.isArray(body.entries) || !Array.isArray(body.attempts)) {
    throw new ValidationError('Provide guest entries and attempts arrays.');
  }
  if (body.entries.length > MAX_GUEST_IMPORT_RECORDS_PER_TYPE || body.attempts.length > MAX_GUEST_IMPORT_RECORDS_PER_TYPE) {
    throw new HttpError(413, 'IMPORT_BATCH_TOO_LARGE', 'Import at most 100 entries and 100 attempts per request.');
  }
  const reasons = new Map<string, ReasonCode>();
  const entries = body.entries.map((value: unknown) => {
    const entry = requireBody(value);
    const id = guestId(entry.id, 'entry');
    if (reasons.has(id)) throw new ValidationError('Duplicate guest entry id.');
    const procrastinationReason = validateReasonCode(entry.procrastinationReason);
    const taskDescription = validateTaskDescription(entry.taskDescription);
    if (taskDescription.includes('\0')) throw new ValidationError('Invalid task description.');
    reasons.set(id, procrastinationReason);
    return { id, taskDescription, procrastinationReason, recordedAt: guestTimestamp(entry.recordedAt) };
  });
  const attemptIds = new Set<string>();
  const attemptedEntries = new Set<string>();
  const attempts = body.attempts.map((value: unknown) => {
    const attempt = requireBody(value);
    const id = guestId(attempt.id, 'attempt');
    const entryId = guestId(attempt.entryId, 'entry');
    const reason = reasons.get(entryId);
    if (!reason) throw new ValidationError('Attempt must reference an entry in this import.');
    if (attemptIds.has(id) || attemptedEntries.has(entryId)) {
      throw new ValidationError('Duplicate guest attempt or entry reference.');
    }
    attemptIds.add(id);
    attemptedEntries.add(entryId);
    const strategyCode = strategyByReason[reason];
    if (attempt.strategyCode !== strategyCode) throw new ValidationError('Invalid guest strategy.');
    const feedback = attempt.feedback === null ? null : validateFeedback(attempt.feedback);
    const feedbackRecordedAt = attempt.feedbackRecordedAt === null ? null : guestTimestamp(attempt.feedbackRecordedAt);
    if ((feedback === null) !== (feedbackRecordedAt === null)) {
      throw new ValidationError('Guest feedback and its timestamp must be provided together.');
    }
    return { id, entryId, strategyCode, feedback, feedbackRecordedAt };
  });
  return { entries, attempts };
}
