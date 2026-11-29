import { reasonLabel, strategyLabel } from '../catalog.ts';
import { formatDate } from '../format.ts';
import type { DemoDataState } from '../use-demo-data.ts';
import { MESSAGES } from '../validation.ts';

interface DemoDataSectionProps {
  state: DemoDataState;
}

export default function DemoDataSection({ state }: DemoDataSectionProps) {
  return (
    <section aria-labelledby="demo-data-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">
            Fictional examples
          </p>
          <h2 id="demo-data-heading" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
            Demo Data
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">
            Realistic examples for inspiration — read-only and never counted in your insights.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          Read-only
        </span>
      </div>

      {state.status === 'loading' && (
        <div className="mt-5">
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <span
              aria-hidden="true"
              className="h-2 w-2 animate-pulse rounded-full bg-brand-500"
            />
            {MESSAGES.demoLoading}
          </p>
          <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="flex items-start gap-2 text-sm font-semibold text-rose-800">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a1 1 0 0 1 1 1v5a1 1 0 1 1-2 0v-5a1 1 0 0 1 1-1Zm0 9.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z" />
            </svg>
            {MESSAGES.demoError}
          </p>
          <p className="mt-1.5 text-sm text-rose-700/80">
            Your own entries and insights are unaffected.
          </p>
        </div>
      )}

      {state.status === 'success' &&
        (state.entries.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-8 text-center">
            <span
              aria-hidden="true"
              className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm"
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
            <p className="mt-3 text-sm font-semibold text-slate-700">No Demo Data available.</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Check back later — your own entries still work as usual.
            </p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {state.entries.map((entry) => (
              <li
                key={entry.id}
                className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-4 transition hover:border-brand-200 hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words text-sm font-semibold text-ink">
                    {entry.taskDescription}
                  </h3>
                  <time
                    dateTime={entry.recordedAt}
                    className="shrink-0 text-[11px] font-medium text-slate-400"
                  >
                    {formatDate(entry.recordedAt)}
                  </time>
                </div>
                <p className="mt-2 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                  {reasonLabel(entry.procrastinationReason)}
                </p>
                {entry.strategyAttempt && (
                  <p className="mt-2 text-xs text-slate-500">
                    <span className="font-medium">Strategy:</span>{' '}
                    {strategyLabel(entry.strategyAttempt.strategyCode)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
