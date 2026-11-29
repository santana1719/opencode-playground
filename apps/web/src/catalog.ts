// Predefined catalog from docs/requirements.md §6.5. Catalog order also fixes
// the tie-break used by Basic Insights in a later story. Codes and mappings are
// stable; display labels are selected from the typed dictionary in i18n.ts.

import { translate } from './i18n.ts';
import type {
  Locale,
  ReasonCode,
  StrategyCode,
  StrategyFeedback,
} from './types.ts';

export interface ReasonOption {
  code: ReasonCode;
  strategyCode: StrategyCode;
}

export const reasonCatalog: readonly ReasonOption[] = [
  { code: 'feeling_overwhelmed', strategyCode: 'break_into_five_minute_step' },
  { code: 'fear_of_failure', strategyCode: 'write_imperfect_first_draft' },
  { code: 'low_motivation', strategyCode: 'commit_to_two_minutes' },
  { code: 'not_knowing_where_to_start', strategyCode: 'write_down_first_concrete_action' },
  { code: 'tiredness', strategyCode: 'take_short_restorative_break' },
];

export function reasonLabel(code: ReasonCode, locale: Locale = 'en'): string {
  return translate(locale).reasonLabels[code] ?? code;
}

export function strategyForReason(code: ReasonCode): ReasonOption | undefined {
  return reasonCatalog.find((option) => option.code === code);
}

export function strategyLabel(code: StrategyCode, locale: Locale = 'en'): string {
  return translate(locale).strategyLabels[code] ?? code;
}

export interface FeedbackOption {
  value: StrategyFeedback;
}

export const feedbackCatalog: readonly FeedbackOption[] = [
  { value: 'helped' },
  { value: 'partially_helped' },
  { value: 'not_helped' },
];

export function feedbackLabel(code: StrategyFeedback, locale: Locale = 'en'): string {
  return translate(locale).feedbackLabels[code] ?? code;
}
