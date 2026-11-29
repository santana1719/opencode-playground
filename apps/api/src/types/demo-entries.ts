// Explicit types for the read-only Demo Data API. Reason Codes and Strategy Codes
// come from the catalog in docs/requirements.md §6.5; personal records never enter
// this module or the API.

export type OwnerId = 'public_demo';

export type ReasonCode =
  | 'feeling_overwhelmed'
  | 'fear_of_failure'
  | 'low_motivation'
  | 'not_knowing_where_to_start'
  | 'tiredness';

// Catalog order from docs/requirements.md §6.5 also fixes sort tie-breaks.
export const reasonCodes = [
  'feeling_overwhelmed',
  'fear_of_failure',
  'low_motivation',
  'not_knowing_where_to_start',
  'tiredness',
] as const satisfies readonly ReasonCode[];

export type DemoLocale = 'en' | 'ua';

export type DemoSort = 'newest' | 'oldest' | 'title_az';

export type StrategyCode =
  | 'break_into_five_minute_step'
  | 'write_imperfect_first_draft'
  | 'commit_to_two_minutes'
  | 'write_down_first_concrete_action'
  | 'take_short_restorative_break';

export type StrategyFeedback = 'helped' | 'partially_helped' | 'not_helped' | null;

export interface ProcrastinationEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: ReasonCode;
  recordedAt: string;
  ownerId: OwnerId;
}

export interface StrategyAttempt {
  id: string;
  entryId: string;
  strategyCode: StrategyCode;
  feedback: StrategyFeedback;
  feedbackRecordedAt: string | null;
}

export interface DemoDataEntry extends ProcrastinationEntry {
  strategyAttempt: StrategyAttempt | null;
}

export interface DemoDataEntriesResponse {
  entries: DemoDataEntry[];
}

export const DEMO_DATA_UNAVAILABLE_MESSAGE = 'Could not load Demo Data.';

export interface DemoDataErrorResponse {
  error: {
    code: 'DEMO_DATA_UNAVAILABLE';
    message: string;
  };
}

export const DEMO_DATA_UNAVAILABLE_ERROR: DemoDataErrorResponse = {
  error: {
    code: 'DEMO_DATA_UNAVAILABLE',
    message: DEMO_DATA_UNAVAILABLE_MESSAGE,
  },
};

export class DemoDataUnavailableError extends Error {
  constructor() {
    super(DEMO_DATA_UNAVAILABLE_MESSAGE);
    this.name = 'DemoDataUnavailableError';
  }

  get code(): 'DEMO_DATA_UNAVAILABLE' {
    return 'DEMO_DATA_UNAVAILABLE';
  }
}

export const INVALID_DEMO_DATA_QUERY_MESSAGE = 'Invalid Demo Data query.';

export interface InvalidDemoDataQueryErrorResponse {
  error: {
    code: 'INVALID_DEMO_DATA_QUERY';
    message: string;
  };
}

export const INVALID_DEMO_DATA_QUERY_ERROR: InvalidDemoDataQueryErrorResponse = {
  error: {
    code: 'INVALID_DEMO_DATA_QUERY',
    message: INVALID_DEMO_DATA_QUERY_MESSAGE,
  },
};

export class InvalidDemoDataQueryError extends Error {
  constructor() {
    super(INVALID_DEMO_DATA_QUERY_MESSAGE);
    this.name = 'InvalidDemoDataQueryError';
  }

  get code(): 'INVALID_DEMO_DATA_QUERY' {
    return 'INVALID_DEMO_DATA_QUERY';
  }
}
