// Pure validation helpers. English strings are the exact ones from
// docs/requirements.md; a Locale selects the translated equivalent.

import { reasonCatalog, strategyForReason } from './catalog.ts';
import { messagesFor } from './i18n.ts';
import {
  OWNER_ID,
  type Locale,
  type ProcrastinationEntry,
  type ReasonCode,
  type StrategyAttempt,
  type StrategyFeedback,
} from './types.ts';

// Kept as the canonical English export for existing callers and tests.
export const MESSAGES = messagesFor('en');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_UTC_MILLISECONDS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function validateTaskDescription(value: string, locale: Locale = 'en'): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return messagesFor(locale).emptyDescription;
  if (trimmed.length > 500) return messagesFor(locale).tooLongDescription;
  return null;
}

export function validateStrategyFeedback(
  value: StrategyFeedback | '',
  locale: Locale = 'en',
): string | null {
  return value === '' ? messagesFor(locale).missingFeedback : null;
}

export function isReasonCode(value: string): value is ReasonCode {
  return reasonCatalog.some((option) => option.code === value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function isIsoUtcTimestamp(value: unknown): value is string {
  return typeof value === 'string' && ISO_UTC_MILLISECONDS_PATTERN.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isStoredEntry(value: unknown): value is ProcrastinationEntry {
  if (!isRecord(value)) return false;
  if (!isUuid(value.id)) return false;
  if (typeof value.taskDescription !== 'string') return false;
  if (value.taskDescription.trim() !== value.taskDescription) return false;
  if (value.taskDescription.length < 1 || value.taskDescription.length > 500) return false;
  if (typeof value.procrastinationReason !== 'string' || !isReasonCode(value.procrastinationReason)) {
    return false;
  }
  if (!isIsoUtcTimestamp(value.recordedAt)) return false;
  return value.ownerId === OWNER_ID;
}

export function isStrategyFeedback(value: unknown): value is StrategyFeedback {
  return value === 'helped' || value === 'partially_helped' || value === 'not_helped';
}

export function isStoredAttempt(
  value: unknown,
  entries: readonly ProcrastinationEntry[],
): value is StrategyAttempt {
  if (!isRecord(value)) return false;
  if (!isUuid(value.id)) return false;

  const entryId = value.entryId;
  if (!isUuid(entryId)) return false;
  const entry = entries.find((candidate) => candidate.id === entryId);
  if (!entry) return false;

  const expectedStrategyCode = strategyForReason(entry.procrastinationReason)?.strategyCode;
  if (value.strategyCode !== expectedStrategyCode) return false;

  if (value.feedback === null) return value.feedbackRecordedAt === null;
  if (!isStrategyFeedback(value.feedback)) return false;
  return isIsoUtcTimestamp(value.feedbackRecordedAt);
}
