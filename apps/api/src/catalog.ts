// Single backend source for the predefined Reason -> Strategy mapping. The seed
// importer and authenticated personal-data routes both use these codes.

import { reasonCodes, type ReasonCode, type StrategyCode } from './types/demo-entries.ts';

export const reasonCatalog = {
  'Feeling overwhelmed': {
    reasonCode: 'feeling_overwhelmed',
    strategyLabel: 'Break the task into a five-minute step',
    strategyCode: 'break_into_five_minute_step',
  },
  'Fear of failure': {
    reasonCode: 'fear_of_failure',
    strategyLabel: 'Write an imperfect first draft',
    strategyCode: 'write_imperfect_first_draft',
  },
  'Low motivation': {
    reasonCode: 'low_motivation',
    strategyLabel: 'Commit to just two minutes',
    strategyCode: 'commit_to_two_minutes',
  },
  'Not knowing where to start': {
    reasonCode: 'not_knowing_where_to_start',
    strategyLabel: 'Write down the first concrete action',
    strategyCode: 'write_down_first_concrete_action',
  },
  Tiredness: {
    reasonCode: 'tiredness',
    strategyLabel: 'Take a short restorative break',
    strategyCode: 'take_short_restorative_break',
  },
} as const;

export type ReasonLabel = keyof typeof reasonCatalog;

export const strategyByReason: Record<ReasonCode, StrategyCode> = {
  feeling_overwhelmed: 'break_into_five_minute_step',
  fear_of_failure: 'write_imperfect_first_draft',
  low_motivation: 'commit_to_two_minutes',
  not_knowing_where_to_start: 'write_down_first_concrete_action',
  tiredness: 'take_short_restorative_break',
};

export function isReasonCode(value: unknown): value is ReasonCode {
  return typeof value === 'string' && (reasonCodes as readonly string[]).includes(value);
}
