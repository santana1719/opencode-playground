import { useRef, useState, type FormEvent } from 'react';
import { feedbackCatalog, feedbackLabel, reasonLabel, strategyLabel } from '../catalog.ts';
import { formatDateTime } from '../format.ts';
import { translate } from '../i18n.ts';
import type {
  Locale,
  PersonalDataState,
  ProcrastinationEntry,
  StrategyAttempt,
  StrategyFeedback,
} from '../types.ts';
import { validateStrategyFeedback } from '../validation.ts';

interface EntryCardProps {
  entry: ProcrastinationEntry;
  attempt: StrategyAttempt | null;
  onGetStrategy: (entryId: string) => void;
  onDeleteEntry: PersonalDataState['deleteEntry'];
  onRecordFeedback: (entryId: string, feedback: StrategyFeedback) => void;
  locale?: Locale;
}

const feedbackTone: Record<StrategyFeedback, string> = {
  helped:
    'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-200 dark:ring-emerald-300/50',
  partially_helped:
    'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-500/20 dark:text-amber-200 dark:ring-amber-300/50',
  not_helped:
    'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-500/20 dark:text-rose-200 dark:ring-rose-300/50',
};

function feedbackChoiceClass(selected: boolean, readOnly: boolean): string {
  const base =
    'relative inline-flex min-w-0 max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition focus-within:ring-2 focus-within:ring-brand-500/30 focus-within:ring-offset-1 dark:focus-within:ring-brand-400/50 dark:focus-within:ring-offset-slate-900';

  if (selected) {
    return `${base} ${readOnly ? 'cursor-default' : 'cursor-pointer'} border-brand-400 bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:border-brand-400/70 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/30`;
  }

  if (readOnly) {
    return `${base} cursor-default border-slate-300 bg-transparent text-slate-600 dark:border-slate-600/80 dark:bg-transparent dark:text-slate-300`;
  }

  return `${base} cursor-pointer border-slate-300 bg-transparent text-slate-700 hover:border-brand-400 hover:bg-brand-50/60 dark:border-slate-500/70 dark:bg-transparent dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-500/10`;
}

function feedbackIndicatorClass(selected: boolean, readOnly: boolean): string {
  const base =
    "relative grid h-4 w-4 shrink-0 place-items-center rounded-full border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/40 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-brand-400/60 dark:peer-focus-visible:ring-offset-slate-900 peer-disabled:opacity-100";

  if (selected) {
    return `${base} border-brand-500 bg-transparent after:h-2 after:w-2 after:rounded-full after:bg-brand-600 after:content-[''] dark:border-brand-400 dark:after:bg-brand-400`;
  }

  return `${base} border-slate-400 bg-transparent dark:border-slate-500/90 dark:bg-transparent${
    readOnly ? ' dark:border-slate-500/70' : ''
  }`;
}

export default function EntryCard({
  entry,
  attempt,
  onGetStrategy,
  onDeleteEntry,
  onRecordFeedback,
  locale = 'en',
}: EntryCardProps) {
  const t = translate(locale);
  const savedFeedback = attempt?.feedback ?? null;
  const feedbackRecorded = savedFeedback !== null;
  const [selectedFeedback, setSelectedFeedback] = useState<StrategyFeedback | ''>(
    attempt?.feedback ?? '',
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const deletion = t.entryCard.deletion;
  const dialog = useRef<HTMLDialogElement>(null);
  const trash = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  function closeDeletion() {
    dialog.current?.close();
    setDeletionOpen(false);
    trash.current?.focus();
  }

  async function confirmDeletion() {
    if (deleting) return;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      if (await onDeleteEntry(entry.id)) {
        dialog.current?.close();
        document.getElementById('task-description')?.focus();
      } else {
        setDeleteFailed(true);
      }
    } catch {
      setDeleteFailed(true);
    } finally {
      setDeleting(false);
    }
  }

  function handleFeedbackSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const error = validateStrategyFeedback(selectedFeedback, locale);
    setFeedbackError(error);
    if (error || !selectedFeedback) return;

    onRecordFeedback(entry.id, selectedFeedback);
  }

  return (
    <article className="panel p-5 transition hover:border-brand-200 hover:shadow-panel-hover dark:hover:border-brand-400/40">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 flex-1 break-words text-base leading-snug font-semibold text-ink">
          {entry.taskDescription}
        </h3>
        <div className="flex min-w-0 max-w-[60%] items-center gap-1.5 sm:gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100 dark:bg-brand-100/15 dark:text-brand-200 dark:ring-brand-400/30">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand-500" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{reasonLabel(entry.procrastinationReason, locale)}</span>
          </span>
          <button ref={trash} type="button" aria-label={deletion.open} aria-haspopup="dialog"
            onClick={() => { setDeleteFailed(false); setDeletionOpen(true); dialog.current?.showModal(); cancel.current?.focus(); }}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 focus-visible:bg-rose-50 focus-visible:text-rose-700 focus-visible:outline-2 focus-visible:outline-rose-600 dark:text-slate-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-200 dark:focus-visible:bg-rose-500/15 dark:focus-visible:text-rose-200 dark:focus-visible:outline-rose-300">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4" aria-hidden="true">
              <path d="M3 5h14M7 5V3h6v2m2 0-1 12H6L5 5m3 3v6m4-6v6" />
            </svg>
          </button>
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby={`delete-${entry.id}`} aria-describedby={`delete-description-${entry.id}`}
        onCancel={event => { event.preventDefault(); if (!deleting) closeDeletion(); }}
        className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-ink shadow-panel backdrop:bg-slate-950/80 dark:border-slate-600 dark:bg-slate-900">
        <h4 id={`delete-${entry.id}`} className="font-semibold">{deletion.title}</h4>
        <p id={`delete-description-${entry.id}`} className="mt-2 text-sm text-slate-600 dark:text-slate-300">{deletion.description}</p>
        {deletionOpen && <p className="mt-2 text-sm font-medium [overflow-wrap:anywhere]">{entry.taskDescription}</p>}
        {deleteFailed && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{deletion.error}</p>}
        {deleting && <p role="status" className="mt-3 text-sm">{deletion.pending}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button ref={cancel} type="button" className="secondary-button" disabled={deleting} onClick={closeDeletion}>{deletion.cancel}</button>
          <button type="button" className="primary-button" disabled={deleting} onClick={() => void confirmDeletion()}>{deletion.confirm}</button>
        </div>
      </dialog>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {t.entryCard.recorded}{' '}
        <time dateTime={entry.recordedAt} className="font-medium text-slate-600 dark:text-slate-300">
          {formatDateTime(entry.recordedAt, locale)}
        </time>
      </p>

      {attempt ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-brand-100 bg-linear-to-br from-brand-50 to-white p-4 dark:border-brand-400/30 dark:from-brand-100/15 dark:to-slate-900/30">
            <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-brand-700 uppercase dark:text-brand-300">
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
              {t.entryCard.strategySuggestion}
            </p>
            <p className="mt-2 text-sm leading-6 font-semibold text-ink">
              {strategyLabel(attempt.strategyCode, locale)}
            </p>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="space-y-3">
            <fieldset disabled={feedbackRecorded} className="min-w-0">
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {t.entryCard.strategyFeedback}
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {feedbackCatalog.map((choice) => {
                  const selected = feedbackRecorded
                    ? savedFeedback === choice.value
                    : selectedFeedback === choice.value;
                  return (
                    <label
                      key={choice.value}
                      htmlFor={`feedback-${choice.value}-${entry.id}`}
                      className={feedbackChoiceClass(selected, feedbackRecorded)}
                    >
                      <input
                        id={`feedback-${choice.value}-${entry.id}`}
                        type="radio"
                        name={`feedback-${entry.id}`}
                        value={choice.value}
                        checked={selected}
                        onChange={() => {
                          setSelectedFeedback(choice.value);
                          setFeedbackError(null);
                        }}
                        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer appearance-none rounded-lg opacity-0 focus-visible:outline-none peer-disabled:cursor-default"
                      />
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none ${feedbackIndicatorClass(selected, feedbackRecorded)}`}
                      />
                      <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">{feedbackLabel(choice.value, locale)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {feedbackRecorded && savedFeedback ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-600 dark:bg-slate-800/60">
                <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {t.entryCard.savedFeedback}{' '}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${feedbackTone[savedFeedback]}`}
                  >
                    {feedbackLabel(savedFeedback, locale)}
                  </span>
                </p>
                {attempt.feedbackRecordedAt && (
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium">{t.entryCard.feedbackRecorded} </span>
                    <time
                      dateTime={attempt.feedbackRecordedAt}
                      title={attempt.feedbackRecordedAt}
                      className="font-medium text-slate-600 dark:text-slate-300"
                    >
                      {formatDateTime(attempt.feedbackRecordedAt, locale)}
                    </time>
                  </p>
                )}
              </div>
            ) : (
              <>
                {feedbackError && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-300"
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
                  {t.entryCard.saveFeedback}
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
          {t.entryCard.getStrategy}
        </button>
      )}
    </article>
  );
}
