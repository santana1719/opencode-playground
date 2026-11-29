// Reason Frequency from personal entries only. Demo Data never reaches this component.

import { reasonCatalog } from '../catalog.ts';
import type { ProcrastinationEntry, ReasonCode } from '../types.ts';
import { MESSAGES } from '../validation.ts';

interface BasicInsightsProps {
  entries: readonly ProcrastinationEntry[];
}

interface ReasonFrequencyRow {
  code: ReasonCode;
  label: string;
  count: number;
}

function reasonFrequency(entries: readonly ProcrastinationEntry[]): ReasonFrequencyRow[] {
  // Mapping in catalog order keeps ties in catalog order, since Array.sort is stable.
  return reasonCatalog
    .map((option) => ({
      code: option.code,
      label: option.label,
      count: entries.filter((entry) => entry.procrastinationReason === option.code).length,
    }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);
}

export default function BasicInsights({ entries }: BasicInsightsProps) {
  const rows = reasonFrequency(entries);
  const largestCount = rows[0]?.count ?? 0;

  return (
    <section aria-labelledby="basic-insights-heading" className="panel p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
            focusable="false"
          >
            <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">
            Your patterns
          </p>
          <h2
            id="basic-insights-heading"
            className="mt-1 text-xl font-bold tracking-tight sm:text-2xl"
          >
            Basic Insights
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">Reason Frequency from your entries only.</p>
        </div>
      </div>

      {rows.length === 0 ? (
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
              <path d="M4 20h16M7 16v-4M12 16V8M17 16v-6" />
            </svg>
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">{MESSAGES.insightsEmpty}</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Record a few entries to see which reasons show up most often.
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-700">Reason Frequency</h3>
            <span className="text-xs tabular-nums text-slate-500">
              {entries.length} {entries.length === 1 ? 'personal entry' : 'personal entries'}
            </span>
          </div>
          <ol className="mt-4 space-y-3">
            {rows.map((row) => (
              <li key={row.code} className="rounded-xl border border-slate-200/70 bg-white p-3.5">
                <p className="text-sm">
                  <span className="font-medium text-slate-700">{row.label} </span>
                  <span className="font-bold tabular-nums text-brand-700">{row.count}</span>
                </p>
                <div
                  role="img"
                  aria-label={`${row.label}: ${row.count} of ${entries.length} personal entries`}
                  className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className="h-full rounded-full bg-linear-to-r from-brand-500 to-brand-700"
                    style={{ width: `${(row.count / largestCount) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-start gap-1.5 text-xs text-slate-500">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="4" y="8" width="12" height="9" rx="2" />
              <path d="M7 8V6a3 3 0 0 1 6 0v2" />
            </svg>
            Demo Data is never included in these counts.
          </p>
        </div>
      )}
    </section>
  );
}
