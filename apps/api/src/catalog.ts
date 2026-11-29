// Backend mirror of the §6.5 catalog. Used to translate the display labels and
// date-only values in data/seed.json into the codes and UTC timestamps in the
// API contract. The frontend keeps its own copy in apps/web/src/catalog.ts.

import type { ReasonCode, StrategyCode } from './types/demo-entries.ts';

interface CatalogRow {
  reasonLabel: string;
  reasonCode: ReasonCode;
  strategyLabel: string;
  strategyCode: StrategyCode;
}

export const demoCatalog: readonly CatalogRow[] = [
  {
    reasonLabel: 'Feeling overwhelmed',
    reasonCode: 'feeling_overwhelmed',
    strategyLabel: 'Break the task into a five-minute step',
    strategyCode: 'break_into_five_minute_step',
  },
  {
    reasonLabel: 'Fear of failure',
    reasonCode: 'fear_of_failure',
    strategyLabel: 'Write an imperfect first draft',
    strategyCode: 'write_imperfect_first_draft',
  },
  {
    reasonLabel: 'Low motivation',
    reasonCode: 'low_motivation',
    strategyLabel: 'Commit to just two minutes',
    strategyCode: 'commit_to_two_minutes',
  },
  {
    reasonLabel: 'Not knowing where to start',
    reasonCode: 'not_knowing_where_to_start',
    strategyLabel: 'Write down the first concrete action',
    strategyCode: 'write_down_first_concrete_action',
  },
  {
    reasonLabel: 'Tiredness',
    reasonCode: 'tiredness',
    strategyLabel: 'Take a short restorative break',
    strategyCode: 'take_short_restorative_break',
  },
];

function findReasonRow(label: string): CatalogRow {
  const row = demoCatalog.find((candidate) => candidate.reasonLabel === label.trim());
  if (!row) throw new Error(`Unknown Procrastination Reason in seed data: ${label}`);
  return row;
}

function findStrategyRow(label: string): CatalogRow {
  const row = demoCatalog.find((candidate) => candidate.strategyLabel === label.trim());
  if (!row) throw new Error(`Unknown Strategy in seed data: ${label}`);
  return row;
}

export function toReasonCode(label: string): ReasonCode {
  return findReasonRow(label).reasonCode;
}

export function toStrategyCode(label: string): StrategyCode {
  return findStrategyRow(label).strategyCode;
}

export function toUtcTimestamp(dateOnly: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    throw new Error(`Expected a date-only seed value, got: ${dateOnly}`);
  }
  return `${dateOnly}T00:00:00.000Z`;
}
