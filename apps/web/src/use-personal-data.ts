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
  type ProcrastinationEntry,
  type ReasonCode,
  type StrategyAttempt,
  type StrategyFeedback,
  type WarningKey,
} from './types.ts';

export interface PersonalData {
  entries: ProcrastinationEntry[];
  attempts: StrategyAttempt[];
  warnings: WarningKey[];
  addEntry: (taskDescription: string, reason: ReasonCode) => void;
  addStrategyAttempt: (entryId: string) => void;
  recordFeedback: (entryId: string, feedback: StrategyFeedback) => void;
}

export function usePersonalData(): PersonalData {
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
  }

  function addStrategyAttempt(entryId: string) {
    if (attempts.some((attempt) => attempt.entryId === entryId)) return;

    const entry = entries.find((candidate) => candidate.id === entryId);
    const strategyCode = entry && strategyForReason(entry.procrastinationReason)?.strategyCode;
    if (!strategyCode) return;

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
  }

  function recordFeedback(entryId: string, feedback: StrategyFeedback) {
    const existing = attempts.find((attempt) => attempt.entryId === entryId);
    if (!existing || existing.feedback !== null) return;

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
  }

  return { entries, attempts, warnings, addEntry, addStrategyAttempt, recordFeedback };
}
