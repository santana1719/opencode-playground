import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { ATTEMPTS_STORAGE_KEY, ENTRIES_STORAGE_KEY } from './storage.ts';

vi.mock('./auth-api.ts', () => ({
  getAuthSession: async () => null,
  signInEmail: async () => ({ id: 'account', email: 'user@example.test' }),
  signOutEmail: async () => undefined,
}));

const recordedAt = '2026-12-01T12:00:00.000Z';
const entry = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', taskDescription: 'Guest report',
  procrastinationReason: 'tiredness', recordedAt, ownerId: 'public_demo',
};
const attempt = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3302', entryId: entry.id,
  strategyCode: 'take_short_restorative_break', feedback: 'helped', feedbackRecordedAt: recordedAt,
};
const snapshot = { entries: [entry], attempts: [attempt] };
const counts = { entries: { imported: 1, skipped: 0 }, attempts: { imported: 0, skipped: 1 } };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(snapshot.entries));
  localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(snapshot.attempts));
});

function expectGuestStorageUnchanged() {
  expect(localStorage.getItem(ENTRIES_STORAGE_KEY)).toBe(JSON.stringify(snapshot.entries));
  expect(localStorage.getItem(ATTEMPTS_STORAGE_KEY)).toBe(JSON.stringify(snapshot.attempts));
}

async function signIn() {
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText('Email'), { target: { value: 'user@example.test' } });
  fireEvent.change(dialog.getByLabelText('Password'), { target: { value: 'fictional-password' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('button', { name: 'Sign out' });
}

it('sends the complete snapshot only after confirmation and reloads account entries', async () => {
  let finish!: (response: Response) => void;
  let reads = 0;
  const send = vi.fn<(init?: RequestInit) => Promise<Response>>(
    () => new Promise(resolve => { finish = resolve; }),
  );
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/personal/import') return send(init);
    if (url === '/api/personal/entries') {
      reads++;
      return Response.json({
        entries: reads === 1 ? [] : [{ ...entry, taskDescription: 'Account report', ownerId: 'account' }],
        attempts: [],
      });
    }
    return Response.json({ entries: [] });
  }));
  render(<App />);
  expect(screen.queryByText('Import guest data')).not.toBeInTheDocument();
  await signIn();
  const panel = screen.getByRole('region', { name: 'Import guest data' });
  expect(within(panel).getByText('Procrastination Entries: 1. Strategy Attempts: 1.')).toBeInTheDocument();
  expect(send).not.toHaveBeenCalled();
  await screen.findByText('You have no saved entries yet.');
  expect(screen.queryByText(entry.taskDescription)).not.toBeInTheDocument();

  const review = () => fireEvent.click(within(panel).getByRole('button', { name: 'Review guest import' }));
  review();
  fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }));
  expect(send).not.toHaveBeenCalled();
  review();
  const confirm = within(panel).getByRole('button', { name: 'Confirm import' });
  fireEvent.click(confirm);
  expect(confirm).toBeDisabled();
  expect(within(panel).getByText('Importing guest records…')).toBeInTheDocument();
  expect(send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    method: 'POST', credentials: 'same-origin', body: JSON.stringify(snapshot),
  }));
  await act(async () => finish(Response.json(counts)));
  expect(within(panel).getByText('Procrastination Entries: 1 imported, 0 skipped.')).toBeInTheDocument();
  expect(within(panel).getByText('Strategy Attempts: 0 imported, 1 skipped.')).toBeInTheDocument();
  expect(await screen.findByText('Account report')).toBeInTheDocument();
  expect(reads).toBe(2);
  expectGuestStorageUnchanged();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText(entry.taskDescription)).toBeInTheDocument();
  expect(screen.queryByText('Account report')).not.toBeInTheDocument();
});

it('shows a localized retryable error without refreshing account data or clearing guest records', async () => {
  const fetchMock = vi.fn(async (url: string) => url === '/api/personal/import'
    ? Response.json({ error: { code: 'PERSONAL_DATA_UNAVAILABLE' } }, { status: 500 })
    : Response.json({ entries: [], attempts: [] }));
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: 'UA' }));
  fireEvent.click(screen.getByRole('button', { name: 'Темна тема' }));
  const panel = screen.getByRole('region', { name: 'Імпорт гостьових даних' });
  fireEvent.click(within(panel).getByRole('button', { name: 'Переглянути гостьові записи для імпорту' }));
  const confirm = within(panel).getByRole('button', { name: 'Підтвердити імпорт' });
  fireEvent.click(confirm);
  expect(await within(panel).findByRole('alert')).toHaveTextContent('Гостьові записи не змінено');
  expect(confirm).toBeEnabled();
  expect(document.documentElement).toHaveClass('dark');
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/personal/entries')).toHaveLength(1);
  expectGuestStorageUnchanged();
});

it('keeps a successful import visible when account refresh fails and retries only the read', async () => {
  let reads = 0;
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/personal/import') return Response.json({
      entries: { imported: 6, skipped: 0 }, attempts: { imported: 3, skipped: 0 },
    });
    if (url === '/api/personal/entries') {
      reads++;
      if (reads === 2) return Response.json({}, { status: 500 });
      if (reads === 3) return Response.json({
        entries: [{ ...entry, taskDescription: 'Refreshed account report', ownerId: 'account' }], attempts: [],
      });
    }
    return Response.json({ entries: [], attempts: [] });
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  await signIn();
  await screen.findByText('You have no saved entries yet.');
  const panel = within(screen.getByRole('region', { name: 'Import guest data' }));
  fireEvent.click(panel.getByRole('button', { name: 'Review guest import' }));
  fireEvent.click(panel.getByRole('button', { name: 'Confirm import' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your account entries');
  expect(panel.getByText('Guest import complete.')).toBeInTheDocument();
  expect(panel.getByText('Procrastination Entries: 6 imported, 0 skipped.')).toBeInTheDocument();
  expect(panel.getByText('Strategy Attempts: 3 imported, 0 skipped.')).toBeInTheDocument();
  expect(panel.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Refreshed account report')).toBeInTheDocument();
  expect(panel.getByText('Guest import complete.')).toBeInTheDocument();
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/personal/import')).toHaveLength(1);
  expectGuestStorageUnchanged();
});
