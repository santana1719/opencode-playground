import { useState, type FormEvent } from 'react';
import { reasonCatalog } from '../catalog.ts';
import { translate } from '../i18n.ts';
import type { Locale, PersonalDataState } from '../types.ts';
import { isReasonCode, validateTaskDescription } from '../validation.ts';

interface EntryFormProps {
  onAddEntry: PersonalDataState['addEntry'];
  locale?: Locale;
}

export default function EntryForm({ onAddEntry, locale = 'en' }: EntryFormProps) {
  const t = translate(locale);
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextDescriptionError = validateTaskDescription(description, locale);
    const nextReasonError = isReasonCode(reason) ? null : t.messages.missingReason;
    setDescriptionError(nextDescriptionError);
    setReasonError(nextReasonError);

    if (nextDescriptionError || !isReasonCode(reason)) return;

    const result = onAddEntry(description.trim(), reason);
    if (!(typeof result === 'boolean' ? result : await result)) return;
    setDescription('');
    setReason('');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="@container space-y-5">
      <div className="grid gap-4 @min-[38rem]:grid-cols-2 @min-[38rem]:items-start">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="task-description"
              className="text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.myEntries.descriptionLabel}
            </label>
            <span
              className="text-xs tabular-nums text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            >
              {description.length}/500
            </span>
          </div>
          <input
            id="task-description"
            name="taskDescription"
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={descriptionError !== null}
            aria-describedby={descriptionError ? 'task-description-error' : undefined}
            placeholder={t.myEntries.descriptionPlaceholder}
            className={`form-field mt-2 ${descriptionError ? 'field-error' : ''}`}
          />
          {descriptionError && (
            <p
              id="task-description-error"
              role="alert"
              className="mt-2 flex items-start gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-300"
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
              {descriptionError}
            </p>
          )}
        </div>

        <div className="min-w-0">
          <label
            htmlFor="procrastination-reason"
            className="text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            {t.myEntries.reasonLabel}
          </label>
          <div className="relative mt-2">
            <select
              id="procrastination-reason"
              name="procrastinationReason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={reasonError !== null}
              aria-describedby={reasonError ? 'procrastination-reason-error' : undefined}
              className={`form-field appearance-none pr-10 ${reasonError ? 'field-error' : ''}`}
            >
              <option value="">{t.myEntries.reasonPlaceholder}</option>
              {reasonCatalog.map((option) => (
                <option key={option.code} value={option.code}>
                  {t.reasonLabels[option.code]}
                </option>
              ))}
            </select>
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
              focusable="false"
            >
              <path d="m6 8 4 4 4-4" />
            </svg>
          </div>
          {reasonError && (
            <p
              id="procrastination-reason-error"
              role="alert"
              className="mt-2 flex items-start gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-300"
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
              {reasonError}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4 dark:border-slate-600/70">
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.myEntries.formHint}</p>
        <button type="submit" className="primary-button">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-4 w-4"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M10 4v12M4 10h12" />
          </svg>
          {t.myEntries.recordEntry}
        </button>
      </div>
    </form>
  );
}
