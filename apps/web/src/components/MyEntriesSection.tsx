import type { ProcrastinationEntry, ReasonCode, StrategyAttempt, StrategyFeedback } from '../types.ts';
import { MESSAGES } from '../validation.ts';
import EntryCard from './EntryCard.tsx';
import EntryForm from './EntryForm.tsx';

interface MyEntriesSectionProps {
  entries: ProcrastinationEntry[];
  attempts: StrategyAttempt[];
  warnings: string[];
  onAddEntry: (taskDescription: string, reason: ReasonCode) => void;
  onGetStrategy: (entryId: string) => void;
  onRecordFeedback: (entryId: string, feedback: StrategyFeedback) => void;
}

export default function MyEntriesSection({
  entries,
  attempts,
  warnings,
  onAddEntry,
  onGetStrategy,
  onRecordFeedback,
}: MyEntriesSectionProps) {
  return (
    <section aria-labelledby="my-entries-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">
            Your workspace
          </p>
          <h2 id="my-entries-heading" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
            My entries
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">
            Private to this browser. Build a clearer picture of what holds you back.
          </p>
        </div>
        {entries.length > 0 && (
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
          </span>
        )}
      </div>

      {warnings.map((message) => (
        <p
          key={message}
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-900"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1Zm0 9.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
          </svg>
          <span>{message}</span>
        </p>
      ))}

      <div className="panel-tint mt-5 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="grid h-7 w-7 place-items-center rounded-lg bg-brand-100 text-brand-700"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-4 w-4"
              focusable="false"
            >
              <path d="M10 4v12M4 10h12" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-slate-700">Record a Procrastination Entry</h3>
        </div>
        <div className="mt-4">
          <EntryForm onAddEntry={onAddEntry} />
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-8 text-center">
          <span
            aria-hidden="true"
            className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-500 shadow-sm"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
              focusable="false"
            >
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <path d="M8 8h8M8 12h8M8 16h4" />
            </svg>
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">{MESSAGES.emptyEntries}</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Add your first entry above to get a strategy and start spotting patterns.
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {entries.map((entry) => (
            <li key={entry.id} className="min-w-0">
              <EntryCard
                entry={entry}
                attempt={attempts.find((attempt) => attempt.entryId === entry.id) ?? null}
                onGetStrategy={onGetStrategy}
                onRecordFeedback={onRecordFeedback}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
