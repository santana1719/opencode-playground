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
    <section
      aria-labelledby="basic-insights-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id="basic-insights-heading" className="text-xl font-semibold">
        Basic Insights
      </h2>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">{MESSAGES.insightsEmpty}</p>
      ) : (
        <>
          <h3 className="mt-4 text-sm font-semibold text-slate-600">Reason Frequency</h3>
          <ol className="mt-3 space-y-3">
            {rows.map((row) => (
              <li key={row.code} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm">
                  <span className="font-medium">{row.label} </span>
                  <span className="font-semibold text-indigo-700">{row.count}</span>
                </p>
                <div
                  role="img"
                  aria-label={`${row.label}: ${row.count} of ${entries.length} personal entries`}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${(row.count / largestCount) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
