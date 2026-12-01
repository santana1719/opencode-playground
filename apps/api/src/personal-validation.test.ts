import { describe, expect, it } from 'vitest';
import { HttpError } from './http-error.ts';
import {
  requireBody,
  validateEntryPatch,
  validateFeedback,
  validateReasonCode,
  validateTaskDescription,
  validateUuid,
} from './personal-validation.ts';

function errorCode(run: () => unknown): string {
  try {
    run();
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(HttpError);
    return (error as HttpError).code;
  }
  throw new Error('Expected validation to fail.');
}

const UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('personal-data validation', () => {
  it('trims and accepts a 1–500 character task description', () => {
    expect(validateTaskDescription('  Finish the report  ')).toBe('Finish the report');
    expect(validateTaskDescription('x'.repeat(500))).toHaveLength(500);
  });

  it('rejects empty and overlong task descriptions', () => {
    expect(errorCode(() => validateTaskDescription('   '))).toBe('VALIDATION_ERROR');
    expect(errorCode(() => validateTaskDescription('x'.repeat(501)))).toBe('VALIDATION_ERROR');
  });

  it('rejects out-of-catalog reasons and feedback values', () => {
    expect(errorCode(() => validateReasonCode('made_up_reason'))).toBe('VALIDATION_ERROR');
    expect(errorCode(() => validateFeedback(null))).toBe('VALIDATION_ERROR');
    expect(validateFeedback('partially_helped')).toBe('partially_helped');
  });

  it('validates UUIDs and request bodies', () => {
    expect(validateUuid(UUID, 'entry')).toBe(UUID);
    expect(errorCode(() => validateUuid('not-a-uuid', 'entry'))).toBe('VALIDATION_ERROR');
    expect(errorCode(() => requireBody([]))).toBe('VALIDATION_ERROR');
  });

  it('requires at least one valid patch field', () => {
    expect(validateEntryPatch({ taskDescription: '  Task ' })).toEqual({
      taskDescription: 'Task',
    });
    expect(errorCode(() => validateEntryPatch({}))).toBe('VALIDATION_ERROR');
    expect(errorCode(() => validateEntryPatch({ procrastinationReason: 'bad' }))).toBe(
      'VALIDATION_ERROR',
    );
  });
});
