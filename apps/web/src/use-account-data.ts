// Account-mode personal data. Every request is authenticated and scoped by the
// session user on the server; this hook never reads or writes browser storage.

import { useEffect, useRef, useState } from 'react';
import { ApiRequestError } from './api-error.ts';
import {
  createPersonalEntry,
  createStrategyAttempt,
  deletePersonalEntry,
  fetchPersonalData,
  recordFeedback as saveFeedback,
} from './personal-api.ts';
import type {
  PersonalDataErrorKey,
  PersonalDataState,
  ProcrastinationEntry,
  ReasonCode,
  StrategyAttempt,
  StrategyFeedback,
} from './types.ts';

function isUnauthenticated(cause: unknown): boolean {
  return cause instanceof ApiRequestError && cause.status === 401;
}

export function useAccountData(onSessionExpired: () => void): PersonalDataState {
  const [entries, setEntries] = useState<ProcrastinationEntry[]>([]);
  const [attempts, setAttempts] = useState<StrategyAttempt[]>([]);
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('loading');
  const [error, setError] = useState<PersonalDataErrorKey | null>(null);
  const active = useRef(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    fetchPersonalData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setEntries(data.entries);
        setAttempts(data.attempts);
        setStatus('ready');
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthenticated(cause)) {
          onSessionExpired();
          return;
        }
        setStatus('error');
        setError('accountLoadError');
      });
    return () => {
      active.current = false;
      controller.abort();
    };
  }, [onSessionExpired]);

  function handleFailure(cause: unknown): false {
    if (!active.current) return false;
    if (isUnauthenticated(cause)) {
      onSessionExpired();
      return false;
    }
    setError('accountSaveError');
    return false;
  }

  async function addEntry(taskDescription: string, reason: ReasonCode): Promise<boolean> {
    if (saving || status !== 'ready') return false;
    setSaving(true);
    setError(null);
    try {
      const entry = await createPersonalEntry({ taskDescription, procrastinationReason: reason });
      setEntries((current) => [...current, entry]);
      return true;
    } catch (cause) {
      return handleFailure(cause);
    } finally {
      setSaving(false);
    }
  }

  async function addStrategyAttempt(entryId: string): Promise<boolean> {
    setError(null);
    if (saving || attempts.some((attempt) => attempt.entryId === entryId)) return false;
    setSaving(true);
    try {
      const attempt = await createStrategyAttempt(entryId);
      setAttempts((current) => [...current, attempt]);
      return true;
    } catch (cause) {
      return handleFailure(cause);
    } finally {
      setSaving(false);
    }
  }

  async function recordFeedback(entryId: string, feedback: StrategyFeedback): Promise<boolean> {
    setError(null);
    const existing = attempts.find((attempt) => attempt.entryId === entryId);
    if (saving || existing === undefined || existing.feedback !== null) return false;
    setSaving(true);
    try {
      const updated = await saveFeedback(existing.id, feedback);
      setAttempts((current) => current.map((attempt) => (attempt.id === updated.id ? updated : attempt)));
      return true;
    } catch (cause) {
      return handleFailure(cause);
    } finally {
      setSaving(false);
    }
  }

  return {
    entries,
    attempts,
    warnings: [],
    status,
    saving,
    error,
    addEntry,
    async deleteEntry(entryId) {
      if (saving || status !== 'ready') return false;
      setSaving(true);
      try {
        await deletePersonalEntry(entryId);
        if (!active.current) return false;
        setEntries(current => current.filter(entry => entry.id !== entryId));
        setAttempts(current => current.filter(attempt => attempt.entryId !== entryId));
        return true;
      } catch (error) {
        if (active.current && isUnauthenticated(error)) onSessionExpired();
        return false;
      } finally {
        setSaving(false);
      }
    },
    addStrategyAttempt,
    recordFeedback,
  };
}
