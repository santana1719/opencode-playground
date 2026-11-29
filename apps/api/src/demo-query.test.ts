import { describe, expect, it } from 'vitest';
import { applyDemoDataQuery, parseDemoDataQuery } from './demo-query.ts';
import type { DemoDataEntry, ReasonCode } from './types/demo-entries.ts';

function entry(
  suffix: string,
  taskDescription: string,
  procrastinationReason: ReasonCode,
  recordedAt: string,
): DemoDataEntry {
  return {
    id: `00000000-0000-4000-8000-${suffix.padStart(12, '0')}`,
    taskDescription,
    procrastinationReason,
    recordedAt,
    ownerId: 'public_demo',
    strategyAttempt: null,
  };
}

const entries: DemoDataEntry[] = [
  entry('1', 'Start studying for a mathematics exam', 'feeling_overwhelmed', '2026-10-26T00:00:00.000Z'),
  entry('2', 'Send an important email to my teacher', 'fear_of_failure', '2026-10-28T00:00:00.000Z'),
  entry('11', 'Start a new web development project', 'not_knowing_where_to_start', '2026-11-18T00:00:00.000Z'),
  entry('14', 'Plan the first steps of a personal project', 'not_knowing_where_to_start', '2026-11-24T00:00:00.000Z'),
];

const ids = (rows: readonly DemoDataEntry[]) => rows.map((row) => row.id);

describe('parseDemoDataQuery', () => {
  it('supplies contract defaults and trims q', () => {
    expect(parseDemoDataQuery({})).toEqual({
      q: '',
      reason: null,
      sort: 'newest',
      locale: 'en',
    });
    expect(parseDemoDataQuery({ q: '  exam  ' }).q).toBe('exam');
    expect(parseDemoDataQuery({ q: '   ' }).q).toBe('');
  });

  it('accepts every supported value', () => {
    expect(
      parseDemoDataQuery({
        q: 'start',
        reason: 'not_knowing_where_to_start',
        sort: 'title_az',
        locale: 'ua',
      }),
    ).toEqual({
      q: 'start',
      reason: 'not_knowing_where_to_start',
      sort: 'title_az',
      locale: 'ua',
    });
  });

  it('ignores unknown parameter names', () => {
    expect(parseDemoDataQuery({ pageSize: '10', taskDescription: 'personal' }).q).toBe('');
  });

  it.each([
    { query: { reason: 'unknown_reason' }, label: 'unsupported reason' },
    { query: { sort: 'random' }, label: 'unsupported sort' },
    { query: { locale: 'pl' }, label: 'unsupported locale' },
    { query: { reason: '' }, label: 'empty reason' },
    { query: { q: ['a', 'b'] }, label: 'duplicate q' },
    { query: { sort: ['newest', 'oldest'] }, label: 'duplicate sort' },
    { query: { q: { value: 'a' } }, label: 'nested q' },
    { query: null, label: 'non-object query' },
  ])('rejects $label', ({ query }) => {
    expect(() => parseDemoDataQuery(query)).toThrow('Invalid Demo Data query.');
  });
});

describe('applyDemoDataQuery', () => {
  it('sorts newest-first by recordedAt, catalog order and id', () => {
    const tied = [
      entry('21', 'Plan the first steps of a personal project', 'tiredness', '2026-11-25T00:00:00.000Z'),
      entry('22', 'Plan the first steps of a personal project', 'low_motivation', '2026-11-25T00:00:00.000Z'),
      entry('23', 'Plan the first steps of a personal project', 'low_motivation', '2026-11-25T00:00:00.000Z'),
    ];

    expect(ids(applyDemoDataQuery(tied, parseDemoDataQuery({})))).toEqual([
      tied[1].id,
      tied[2].id,
      tied[0].id,
    ]);
    expect(ids(applyDemoDataQuery(entries, parseDemoDataQuery({ sort: 'newest' })))).toEqual(
      ids([entries[3], entries[2], entries[1], entries[0]]),
    );
  });

  it('sorts oldest-first by recordedAt, catalog order and id', () => {
    expect(ids(applyDemoDataQuery(entries, parseDemoDataQuery({ sort: 'oldest' })))).toEqual(
      ids([entries[0], entries[1], entries[2], entries[3]]),
    );
  });

  it('searches English and Ukrainian titles case-insensitively', () => {
    expect(ids(applyDemoDataQuery(entries, parseDemoDataQuery({ q: 'EXAM' })))).toEqual([
      entries[0].id,
    ]);
    expect(ids(applyDemoDataQuery(entries, parseDemoDataQuery({ q: 'іспиту' })))).toEqual([
      entries[0].id,
    ]);
    expect(applyDemoDataQuery(entries, parseDemoDataQuery({ q: 'no such task' }))).toEqual([]);
  });

  it('filters by Reason Code and combines search, filter and sort', () => {
    expect(ids(applyDemoDataQuery(entries, parseDemoDataQuery({ reason: 'fear_of_failure' })))).toEqual([
      entries[1].id,
    ]);
    expect(
      ids(
        applyDemoDataQuery(
          entries,
          parseDemoDataQuery({
            q: 'start',
            reason: 'not_knowing_where_to_start',
            sort: 'oldest',
          }),
        ),
      ),
    ).toEqual([entries[2].id]);
  });

  it('sorts by visible Ukrainian titles with deterministic tie-breaks', () => {
    expect(
      ids(applyDemoDataQuery(entries, parseDemoDataQuery({ sort: 'title_az', locale: 'ua' }))),
    ).toEqual(ids([entries[1], entries[2], entries[0], entries[3]]));

    const tiedTitles = [
      entry('31', 'Clean my apartment', 'tiredness', '2026-11-02T00:00:00.000Z'),
      entry('32', 'Clean my apartment', 'tiredness', '2026-11-03T00:00:00.000Z'),
      entry('33', 'Clean my apartment', 'tiredness', '2026-11-03T00:00:00.000Z'),
    ];
    expect(
      ids(applyDemoDataQuery(tiedTitles, parseDemoDataQuery({ sort: 'title_az', locale: 'en' }))),
    ).toEqual([tiedTitles[1].id, tiedTitles[2].id, tiedTitles[0].id]);
  });

  it('sorts by visible English titles when locale is en', () => {
    expect(
      ids(applyDemoDataQuery(entries, parseDemoDataQuery({ sort: 'title_az', locale: 'en' }))),
    ).toEqual(ids([entries[3], entries[1], entries[2], entries[0]]));
  });

  it('does not mutate the repository result', () => {
    const before = structuredClone(entries);
    applyDemoDataQuery(entries, parseDemoDataQuery({ sort: 'oldest' }));
    expect(entries).toEqual(before);
  });
});
