import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import type { DemoEntry, ProcrastinationEntry } from './types.ts';
import { LOCALE_STORAGE_KEY } from './use-locale.ts';
import { THEME_STORAGE_KEY } from './use-theme.ts';

vi.mock('./auth-api.ts', () => ({ getAuthSession: async () => null }));

const ENTRIES_KEY = 'unstuck.personalEntries.v1';

function mockDemoFetch(entries: DemoEntry[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ entries }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
}

async function renderApp() {
  const result = render(<App />);
  await act(async () => {});
  return result;
}

function stubSystemTheme(isDark: boolean) {
  let dark = isDark;
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: dark }) as MediaQueryList),
  );
  return (next: boolean) => {
    dark = next;
  };
}

describe('language switching', () => {
  beforeEach(() => {
    localStorage.clear();
    mockDemoFetch();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('switches accessible controls, validation and labels, then persists Ukrainian', async () => {
    const { unmount } = await renderApp();

    const switcher = screen.getByRole('group', { name: 'Language' });
    const enButton = within(switcher).getByRole('button', { name: 'EN' });
    const uaButton = within(switcher).getByRole('button', { name: 'UA' });
    expect(enButton).toHaveAttribute('aria-pressed', 'true');
    expect(uaButton).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(uaButton);

    expect(within(switcher).getByRole('button', { name: 'UA' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement.lang).toBe('uk');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('ua');
    expect(screen.getByRole('heading', { name: 'Мої записи', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Причина прокрастинації' }),
    ).toBeInTheDocument();
    const themeSwitcher = screen.getByRole('group', { name: 'Тема' });
    expect(within(themeSwitcher).getByRole('button', { name: 'Світла тема' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const myEntries = screen.getByRole('region', { name: 'Мої записи' });
    fireEvent.click(within(myEntries).getByRole('button', { name: 'Записати' }));
    expect(within(myEntries).getByText('Введіть опис справи.')).toBeInTheDocument();
    expect(within(myEntries).getByText('Виберіть причину прокрастинації.')).toBeInTheDocument();

    fireEvent.change(within(myEntries).getByRole('textbox', { name: 'Опис справи' }), {
      target: { value: 'Закінчити звіт' },
    });
    fireEvent.change(within(myEntries).getByRole('combobox', { name: 'Причина прокрастинації' }), {
      target: { value: 'fear_of_failure' },
    });
    fireEvent.click(within(myEntries).getByRole('button', { name: 'Записати' }));
    fireEvent.click(within(myEntries).getByRole('button', { name: 'Отримати стратегію' }));

    expect(
      within(myEntries).getByText('Напишіть перший, недосконалий варіант'),
    ).toBeInTheDocument();
    expect(within(myEntries).getByRole('radio', { name: 'Допомогло' })).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(ENTRIES_KEY) ?? '[]') as {
      procrastinationReason: string;
      taskDescription: string;
    }[];
    expect(stored[0]).toMatchObject({
      taskDescription: 'Закінчити звіт',
      procrastinationReason: 'fear_of_failure',
    });

    unmount();
    await renderApp();
    expect(screen.getByRole('heading', { name: 'Мої записи', level: 2 })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('uk');
  });

  it('formats visible dates in Ukrainian while keeping the stored ISO timestamp', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T12:34:00.000Z'));
    const { unmount } = await renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'UA' }));

    const myEntries = screen.getByRole('region', { name: 'Мої записи' });
    fireEvent.change(within(myEntries).getByRole('textbox', { name: 'Опис справи' }), {
      target: { value: 'Закінчити звіт' },
    });
    fireEvent.change(within(myEntries).getByRole('combobox', { name: 'Причина прокрастинації' }), {
      target: { value: 'fear_of_failure' },
    });
    fireEvent.click(within(myEntries).getByRole('button', { name: 'Записати' }));

    const label = '25 лист. 2026 р., 12:34 UTC';
    expect(within(myEntries).getByText(label)).toHaveAttribute(
      'datetime',
      '2026-11-25T12:34:00.000Z',
    );
    expect(screen.queryByText('25 Nov 2026, 12:34 UTC')).not.toBeInTheDocument();

    unmount();
    await renderApp();
    expect(
      within(screen.getByRole('region', { name: 'Мої записи' })).getByText(label),
    ).toHaveAttribute('datetime', '2026-11-25T12:34:00.000Z');
  });

  it('translates Demo Data titles only and leaves personal titles untouched', async () => {
    const demo: DemoEntry = {
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      taskDescription: 'Clean my apartment',
      procrastinationReason: 'feeling_overwhelmed',
      recordedAt: '2026-11-05T00:00:00.000Z',
      ownerId: 'public_demo',
    };
    const personal: ProcrastinationEntry = {
      id: '8f14e45f-ea0a-4b1f-8e63-14b2a6d05e55',
      taskDescription: 'Clean my apartment',
      procrastinationReason: 'tiredness',
      recordedAt: '2026-11-25T12:00:00.000Z',
      ownerId: 'public_demo',
    };
    mockDemoFetch([demo]);
    localStorage.setItem(ENTRIES_KEY, JSON.stringify([personal]));

    const { unmount } = await renderApp();
    expect(
      within(screen.getByRole('region', { name: 'Demo Data' })).getByText('Clean my apartment'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'UA' }));
    // Switching locale makes the Demo Data request refetch with the new locale.
    await act(async () => {});

    expect(
      within(screen.getByRole('region', { name: 'Приклади' })).getByText('Прибрати в квартирі'),
    ).toBeInTheDocument();
    const myEntries = screen.getByRole('region', { name: 'Мої записи' });
    expect(within(myEntries).getByText('Clean my apartment')).toBeInTheDocument();
    expect(within(myEntries).queryByText('Прибрати в квартирі')).not.toBeInTheDocument();

    unmount();
    await renderApp();
    expect(
      within(screen.getByRole('region', { name: 'Приклади' })).getByText('Прибрати в квартирі'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Мої записи' })).getByText('Clean my apartment'),
    ).toBeInTheDocument();
  });
});

describe('dark mode', () => {
  beforeEach(() => {
    localStorage.clear();
    mockDemoFetch();
  });

  it('respects the system scheme first, then persists an explicit choice', async () => {
    const setSystemTheme = stubSystemTheme(true);
    const { unmount } = await renderApp();

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    const themeSwitcher = screen.getByRole('group', { name: 'Theme' });
    const lightButton = within(themeSwitcher).getByRole('button', { name: 'Light theme' });
    const darkButton = within(themeSwitcher).getByRole('button', { name: 'Dark theme' });
    expect(darkButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(lightButton);
    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(lightButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(themeSwitcher).getByRole('button', { name: 'Dark theme' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    // The saved choice wins over a changed system preference after a reload.
    setSystemTheme(false);
    unmount();
    await renderApp();
    expect(document.documentElement).toHaveClass('dark');
  });

  it('defaults to light when the system prefers light and no choice is saved', async () => {
    stubSystemTheme(false);
    await renderApp();

    expect(document.documentElement).not.toHaveClass('dark');
    expect(
      within(screen.getByRole('group', { name: 'Theme' })).getByRole('button', {
        name: 'Light theme',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
