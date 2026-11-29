import { useState, type FormEvent } from 'react';
import { feedbackCatalog, feedbackLabel, reasonLabel, strategyLabel } from '../catalog.ts';
import type { ProcrastinationEntry, StrategyAttempt, StrategyFeedback } from '../types.ts';
import { validateStrategyFeedback } from '../validation.ts';

interface EntryCardProps {
  entry: ProcrastinationEntry;
  attempt: StrategyAttempt | null;
  onGetStrategy: (entryId: string) => void;
  onRecordFeedback: (entryId: string, feedback: StrategyFeedback) => void;
}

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
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="break-words font-semibold">{entry.taskDescription}</h3>
      <dl className="mt-2 space-y-1 text-sm text-slate-600">
        <div>
          <dt className="inline font-medium">Procrastination Reason: </dt>
          <dd className="inline">{reasonLabel(entry.procrastinationReason)}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Recorded: </dt>
          <dd className="inline">{entry.recordedAt}</dd>
        </div>
      </dl>

      {attempt ? (
        <>
          <p className="mt-3 text-sm">
            <span className="font-medium">Strategy Suggestion: </span>
            <span>{strategyLabel(attempt.strategyCode)}</span>
          </p>
          <form onSubmit={handleFeedbackSubmit} className="mt-3">
            <fieldset disabled={feedbackRecorded}>
              <legend className="text-sm font-medium">Strategy Feedback</legend>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {feedbackCatalog.map((choice) => (
                  <label
                    key={choice.value}
                    htmlFor={`feedback-${choice.value}-${entry.id}`}
                    className="text-sm"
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
                      className="mr-1"
                    />
                    {choice.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {feedbackRecorded ? (
              <>
                <p className="mt-2 text-sm">
                  <span className="font-medium">Saved Strategy Feedback: </span>
                  <span>{feedbackLabel(savedFeedback)}</span>
                </p>
                {attempt.feedbackRecordedAt && (
                  <p className="mt-1 text-sm">
                    <span className="font-medium">Feedback recorded: </span>
                    <span>{attempt.feedbackRecordedAt}</span>
                  </p>
                )}
              </>
            ) : (
              <>
                {feedbackError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {feedbackError}
                  </p>
                )}
                <button
                  type="submit"
                  className="mt-3 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save feedback
                </button>
              </>
            )}
          </form>
        </>
      ) : (
        <button
          type="button"
          onClick={() => onGetStrategy(entry.id)}
          className="mt-3 rounded-lg border border-indigo-600 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          Get strategy
        </button>
      )}
    </article>
  );
}
