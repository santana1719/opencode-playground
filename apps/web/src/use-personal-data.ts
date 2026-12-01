// Owns personal Procrastination Entries, Strategy Attempts, storage warnings
// and the handlers that change them. Personal records never leave the browser.

import { useState } from 'react';
import { strategyForReason } from './catalog.ts';
import {
  loadPersonalEntries,
  loadStrategyAttempts,
  savePersonalEntries,
  saveStrategyAttempts,
} from './storage.ts';
import {
  OWNER_ID,
  type PersonalDataState,
  type ProcrastinationEntry,
  type ReasonCode,
  type StrategyAttempt,
  type StrategyFeedback,
  type WarningKey,
} from './types.ts';

export function usePersonalData(): PersonalDataState {
  const [initial] = useState(() => {
    const loadedEntries = loadPersonalEntries();
    const loadedAttempts = loadStrategyAttempts(loadedEntries.entries);
    const messages: WarningKey[] = [];
    if (loadedEntries.unavailable || loadedAttempts.unavailable) {
      messages.push('storageUnavailable');
    }
    if (loadedEntries.corrupted || loadedAttempts.corrupted) {
      messages.push('corruptedData');
    }
    return {
      entries: loadedEntries.entries,
      attempts: loadedAttempts.attempts,
      warnings: [...new Set(messages)],
    };
  });

  const [entries, setEntries] = useState<ProcrastinationEntry[]>(initial.entries);
  const [attempts, setAttempts] = useState<StrategyAttempt[]>(initial.attempts);
  const [warnings, setWarnings] = useState<WarningKey[]>(initial.warnings);

  function showWarning(message: WarningKey) {
    setWarnings((current) => (current.includes(message) ? current : [...current, message]));
  }

  function addEntry(taskDescription: string, reason: ReasonCode) {
    const entry: ProcrastinationEntry = {
      id: crypto.randomUUID(),
      taskDescription,
      procrastinationReason: reason,
      recordedAt: new Date().toISOString(),
      ownerId: OWNER_ID,
    };
    const nextEntries = [...entries, entry];
    setEntries(nextEntries);

    if (!savePersonalEntries(nextEntries)) {
      showWarning('storageUnavailable');
    }
    return true;
  }

  function addStrategyAttempt(entryId: string) {
    if (attempts.some((attempt) => attempt.entryId === entryId)) return false;

    const entry = entries.find((candidate) => candidate.id === entryId);
    const strategyCode = entry && strategyForReason(entry.procrastinationReason)?.strategyCode;
    if (!strategyCode) return false;

    const attempt: StrategyAttempt = {
      id: crypto.randomUUID(),
      entryId,
      strategyCode,
      feedback: null,
      feedbackRecordedAt: null,
    };
    const nextAttempts = [...attempts, attempt];
    setAttempts(nextAttempts);

    if (!saveStrategyAttempts(nextAttempts)) {
      showWarning('storageUnavailable');
    }
    return true;
  }

  function recordFeedback(entryId: string, feedback: StrategyFeedback) {
    const existing = attempts.find((attempt) => attempt.entryId === entryId);
    if (!existing || existing.feedback !== null) return false;

    const updated: StrategyAttempt = {
      ...existing,
      feedback,
      feedbackRecordedAt: new Date().toISOString(),
    };
    const nextAttempts = attempts.map((attempt) => (attempt.id === existing.id ? updated : attempt));
    setAttempts(nextAttempts);

    if (!saveStrategyAttempts(nextAttempts)) {
      showWarning('storageUnavailable');
    }
    return true;
  }

  return {
    entries,
    attempts,
    warnings,
    status: 'ready',
    error: null,
    addEntry,
    deleteEntry(entryId) {
      const nextEntries = entries.filter(entry => entry.id !== entryId);
      // Persist the parent removal first. If it fails, leave both records intact.
      if (!savePersonalEntries(nextEntries)) return false;
      const nextAttempts = attempts.filter(attempt => attempt.entryId !== entryId);
      if (nextAttempts.length !== attempts.length && !saveStrategyAttempts(nextAttempts)) {
        // The storage loader ignores attempts whose entry no longer exists.
        showWarning('attemptCleanupFailed');
      }
      setEntries(nextEntries);
      setAttempts(nextAttempts);
      return true;
    },
    addStrategyAttempt,
    recordFeedback,
  };
}
