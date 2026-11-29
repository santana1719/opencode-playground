import { useState, type FormEvent } from 'react';
import { feedbackCatalog, feedbackLabel, reasonLabel, strategyLabel } from '../catalog.ts';
import { formatDateTime } from '../format.ts';
import type { ProcrastinationEntry, StrategyAttempt, StrategyFeedback } from '../types.ts';
import { validateStrategyFeedback } from '../validation.ts';

interface EntryCardProps {
  entry: ProcrastinationEntry;
  attempt: StrategyAttempt | null;
  onGetStrategy: (entryId: string) => void;
  onRecordFeedback: (entryId: string, feedback: StrategyFeedback) => void;
}

const feedbackTone: Record<StrategyFeedback, string> = {
  helped: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  partially_helped: 'bg-amber-50 text-amber-700 ring-amber-100',
  not_helped: 'bg-rose-50 text-rose-700 ring-rose-100',
};

export default function EntryCard({
  entry,
  attempt,
  onGetStrategy,
  onRecordFeedback,
}: EntryCardProps) {
  const savedFeedback = attempt?.feedback ?? null;
  const feedbackRecorded = savedFeedback !== null;
  const [selectedFeedback, setSelectedFeedback] = useState<StrategyFeedback | ''>(
    attempt?.feedback ?? '',
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  function handleFeedbackSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const error = validateStrategyFeedback(selectedFeedback);
    setFeedbackError(error);
    if (error || !selectedFeedback) return;

    onRecordFeedback(entry.id, selectedFeedback);
  }

  return (
    <article className="panel p-5 transition hover:border-brand-200 hover:shadow-panel-hover">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="min-w-0 break-words text-base leading-snug font-semibold text-ink">
          {entry.taskDescription}
        </h3>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          {reasonLabel(entry.procrastinationReason)}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Recorded{' '}
        <time dateTime={entry.recordedAt} className="font-medium text-slate-600">
          {formatDateTime(entry.recordedAt)}
        </time>
      </p>

      {attempt ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-brand-100 bg-linear-to-br from-brand-50 to-white p-4">
            <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-brand-700 uppercase">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M10 2a5.5 5.5 0 0 0-3 10.1V14h6v-1.9A5.5 5.5 0 0 0 10 2ZM8 17h4" />
              </svg>
              Strategy Suggestion
            </p>
            <p className="mt-2 text-sm leading-6 font-semibold text-ink">
              {strategyLabel(attempt.strategyCode)}
            </p>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="space-y-3">
            <fieldset disabled={feedbackRecorded}>
              <legend className="text-sm font-semibold text-slate-700">Strategy Feedback</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {feedbackCatalog.map((choice) => (
                  <label
                    key={choice.value}
                    htmlFor={`feedback-${choice.value}-${entry.id}`}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700 has-[:disabled]:cursor-default has-[:disabled]:opacity-70"
                  >
                    <input
                      id={`feedback-${choice.value}-${entry.id}`}
                      type="radio"
                      name={`feedback-${entry.id}`}
                      value={choice.value}
                      checked={
                        feedbackRecorded
                          ? savedFeedback === choice.value
                          : selectedFeedback === choice.value
                      }
                      onChange={() => {
                        setSelectedFeedback(choice.value);
                        setFeedbackError(null);
                      }}
                      className="h-4 w-4 accent-brand-600"
                    />
                    {choice.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {feedbackRecorded && savedFeedback ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm">
                  <span className="font-semibold text-slate-700">Saved Strategy Feedback: </span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${feedbackTone[savedFeedback]}`}
                  >
                    {feedbackLabel(savedFeedback)}
                  </span>
                </p>
                {attempt.feedbackRecordedAt && (
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm text-slate-500">
                    <span className="font-medium">Feedback recorded: </span>
                    <time
                      dateTime={attempt.feedbackRecordedAt}
                      title={attempt.feedbackRecordedAt}
                      className="font-medium text-slate-600"
                    >
                      {formatDateTime(attempt.feedbackRecordedAt)}
                    </time>
                  </p>
                )}
              </div>
            ) : (
              <>
                {feedbackError && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-sm font-medium text-rose-600"
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1Zm0 9.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
                    </svg>
                    {feedbackError}
                  </p>
                )}
                <button type="submit" className="primary-button">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="m4 10 4 4 8-8" />
                  </svg>
                  Save feedback
                </button>
              </>
            )}
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onGetStrategy(entry.id)}
          className="secondary-button mt-4"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M10 2a5.5 5.5 0 0 0-3 10.1V14h6v-1.9A5.5 5.5 0 0 0 10 2ZM8 17h4" />
          </svg>
          Get strategy
        </button>
      )}
    </article>
  );
}
