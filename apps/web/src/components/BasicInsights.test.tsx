import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProcrastinationEntry, ReasonCode } from '../types.ts';
import { MESSAGES } from '../validation.ts';
import BasicInsights from './BasicInsights.tsx';

function personalEntries(reasons: readonly ReasonCode[]): ProcrastinationEntry[] {
  return reasons.map((reason, index) => ({
    id: `3f2504e0-4f89-41d3-9a0c-0305e82c33${index.toString().padStart(2, '0')}`,
    taskDescription: `Postponed task ${index + 1}`,
    procrastinationReason: reason,
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  }));
}

describe('Basic Insights — Reason Frequency', () => {
  it('shows the exact empty message and no chart without personal entries', () => {
    render(<BasicInsights entries={[]} />);

    const insights = screen.getByRole('region', { name: 'Basic Insights' });
    expect(within(insights).getByText(MESSAGES.insightsEmpty)).toBeInTheDocument();
    expect(within(insights).queryByRole('list')).not.toBeInTheDocument();
    expect(within(insights).queryByRole('img')).not.toBeInTheDocument();
  });

  it('orders reasons by count and draws bars proportional to the largest count', () => {
    render(
      <BasicInsights
        entries={personalEntries([
          'feeling_overwhelmed',
          'tiredness',
          'feeling_overwhelmed',
        ])}
      />,
    );

    const insights = screen.getByRole('region', { name: 'Basic Insights' });
    const rows = within(insights).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Feeling overwhelmed 2',
      'Tiredness 1',
    ]);

    const bars = within(insights).getAllByRole('img');
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual([
      'Feeling overwhelmed: 2 of 3 personal entries',
      'Tiredness: 1 of 3 personal entries',
    ]);
    expect(bars[0].firstElementChild).toHaveStyle({ width: '100%' });
    expect(bars[1].firstElementChild).toHaveStyle({ width: '50%' });
  });

  it('breaks count ties by catalog order', () => {
    render(<BasicInsights entries={personalEntries(['tiredness', 'low_motivation'])} />);

    const insights = screen.getByRole('region', { name: 'Basic Insights' });
    expect(within(insights).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Low motivation 1',
      'Tiredness 1',
    ]);
  });

  it('shows every catalog reason that appears in personal entries', () => {
    render(
      <BasicInsights
        entries={personalEntries([
          'not_knowing_where_to_start',
          'fear_of_failure',
          'low_motivation',
        ])}
      />,
    );

    const insights = screen.getByRole('region', { name: 'Basic Insights' });
    expect(within(insights).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Fear of failure 1',
      'Low motivation 1',
      'Not knowing where to start 1',
    ]);
  });
});
