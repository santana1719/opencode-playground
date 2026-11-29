import { reasonLabel, strategyLabel } from '../catalog.ts';
import { demoTitle } from '../demo-titles.ts';
import { formatDate } from '../format.ts';
import { translate } from '../i18n.ts';
import type { Locale } from '../types.ts';
import type { DemoDataState } from '../use-demo-data.ts';
import DemoDataExplorerControls from './DemoDataExplorerControls.tsx';

interface DemoDataSectionProps {
  state: DemoDataState;
  locale?: Locale;
}

export default function DemoDataSection({ state, locale = 'en' }: DemoDataSectionProps) {
  const t = translate(locale);
  const hasFilters =
    state.query.q.trim() !== '' || state.query.reason !== '' || state.query.sort !== 'newest';

  return (
    <section aria-labelledby="demo-data-heading" className="panel p-5 sm:p-6">
      <div className="min-w-0">
        <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase dark:text-brand-300">
          {t.demoData.eyebrow}
        </p>
        <h2
          id="demo-data-heading"
          className="mt-1 text-xl font-bold tracking-tight sm:text-2xl"
        >
          {t.demoData.heading}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {t.demoData.description}
        </p>
      </div>

      <DemoDataExplorerControls
        query={state.query}
        locale={locale}
        showClear={hasFilters}
        onQueryChange={state.setQuery}
        onClearFilters={state.clearFilters}
      />

      {state.status === 'loading' && (
        <div className="mt-5">
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 animate-pulse rounded-full bg-brand-500"
            />
            {t.messages.demoLoading}
          </p>
          <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-600/70"
              />
            ))}
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-400/30 dark:bg-rose-500/10">
          <p className="flex items-start gap-2 text-sm font-semibold text-rose-800 dark:text-rose-200">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1Zm0 9.5a1.25 1.25 0 0 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
            </svg>
            {t.messages.demoError}
          </p>
        </div>
      )}

      {state.status === 'success' &&
        (state.entries.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-8 text-center dark:border-slate-600 dark:bg-slate-900/40">
            <span
              aria-hidden="true"
              className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm dark:bg-slate-800 dark:text-slate-500"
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
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {hasFilters ? t.demoData.noResults : t.demoData.noData}
            </p>
            {!hasFilters && (
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                {t.demoData.noDataHint}
              </p>
            )}
          </div>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {state.entries.map((entry) => (
              <li
                key={entry.id}
                className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-4 transition hover:border-brand-200 hover:shadow-sm dark:border-slate-600/70 dark:bg-slate-900/50 dark:hover:border-brand-400/60"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <h3 className="min-w-0 flex-1 break-words text-sm leading-6 font-semibold text-ink [overflow-wrap:anywhere]">
                    {demoTitle(entry, locale)}
                  </h3>
                  <time
                    dateTime={entry.recordedAt}
                    className="shrink-0 whitespace-nowrap pt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500"
                  >
                    {formatDate(entry.recordedAt, locale)}
                  </time>
                </div>
                <span className="mt-3 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-100 dark:bg-brand-100/15 dark:text-brand-200 dark:ring-brand-400/30">
                  {reasonLabel(entry.procrastinationReason, locale)}
                </span>
                {entry.strategyAttempt && (
                  <p className="mt-2 flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    <span className="font-medium">{t.demoData.strategy}</span>
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      {strategyLabel(entry.strategyAttempt.strategyCode, locale)}
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
