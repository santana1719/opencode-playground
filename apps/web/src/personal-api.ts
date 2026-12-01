// Account-mode client for the authenticated personal-data API. Only the fields
// in this file are sent; guest localStorage records are never included.

import {
  ApiRequestError,
  apiErrorFromResponse,
  isRecord,
  readResponseBody,
} from './api-error.ts';
import type {
  ProcrastinationEntry,
  ReasonCode,
  StrategyAttempt,
  StrategyFeedback,
} from './types.ts';

export interface PersonalDataResponse {
  entries: ProcrastinationEntry[];
  attempts: StrategyAttempt[];
}

export interface GuestImportResult {
  entries: { imported: number; skipped: number };
  attempts: { imported: number; skipped: number };
}

function isImportCount(value: unknown): value is GuestImportResult['entries'] {
  return isRecord(value) && [value.imported, value.skipped].every(
    (count) => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0,
  );
}

export function importGuestData(snapshot: PersonalDataResponse, signal: AbortSignal): Promise<GuestImportResult> {
  return personalRequest('/api/personal/import', {
    method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(snapshot), signal,
  }, 'Could not import guest records.', (body) => {
    if (!isRecord(body) || !isImportCount(body.entries) || !isImportCount(body.attempts)) {
      throw new ApiRequestError(200, null, 'Import response was incomplete.');
    }
    return { entries: body.entries, attempts: body.attempts };
  });
}

const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;

async function personalRequest<T>(
  path: string,
  init: RequestInit,
  fallbackMessage: string,
  parse: (body: unknown) => T,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: 'same-origin' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError(0, null, fallbackMessage);
  }
  const body = await readResponseBody(response);
  if (!response.ok) {
    throw apiErrorFromResponse(response, body, fallbackMessage);
  }
  return parse(body);
}

function requireRecord(body: unknown, message: string): Record<string, unknown> {
  if (!isRecord(body)) throw new ApiRequestError(200, null, message);
  return body;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export async function fetchPersonalData(signal?: AbortSignal): Promise<PersonalDataResponse> {
  return personalRequest(
    '/api/personal/entries',
    { method: 'GET', signal },
    'Could not load account entries.',
    (body) => {
      const data = requireRecord(body, 'Personal data response was incomplete.');
      return {
        entries: asArray(data.entries) as ProcrastinationEntry[],
        attempts: asArray(data.attempts) as StrategyAttempt[],
      };
    },
  );
}

export function deletePersonalEntry(entryId: string): Promise<void> {
  return personalRequest(`/api/personal/entries/${encodeURIComponent(entryId)}`, {
    method: 'DELETE',
  }, 'Could not delete the entry.', () => undefined);
}

export async function createPersonalEntry(input: {
  taskDescription: string;
  procrastinationReason: ReasonCode;
}): Promise<ProcrastinationEntry> {
  return personalRequest(
    '/api/personal/entries',
    {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(input),
    },
    'Could not save the entry.',
    (body) => {
      const data = requireRecord(body, 'Entry response was incomplete.');
      return data.entry as ProcrastinationEntry;
    },
  );
}

export async function createStrategyAttempt(entryId: string): Promise<StrategyAttempt> {
  return personalRequest(
    `/api/personal/entries/${encodeURIComponent(entryId)}/attempts`,
    { method: 'POST', headers: JSON_HEADERS, body: '{}' },
    'Could not create the Strategy Attempt.',
    (body) => {
      const data = requireRecord(body, 'Strategy Attempt response was incomplete.');
      return data.attempt as StrategyAttempt;
    },
  );
}

export async function recordFeedback(
  attemptId: string,
  feedback: StrategyFeedback,
): Promise<StrategyAttempt> {
  return personalRequest(
    `/api/personal/attempts/${encodeURIComponent(attemptId)}/feedback`,
    {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({ feedback }),
    },
    'Could not save the Strategy Feedback.',
    (body) => {
      const data = requireRecord(body, 'Feedback response was incomplete.');
      return data.attempt as StrategyAttempt;
    },
  );
}
