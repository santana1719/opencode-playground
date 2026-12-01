import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { ATTEMPTS_STORAGE_KEY, ENTRIES_STORAGE_KEY } from './storage.ts';

const auth = vi.hoisted(() => ({ getAuthSession: vi.fn() }));
vi.mock('./auth-api.ts', () => auth);

const recordedAt = '2026-12-01T12:00:00.000Z';
const guest = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  taskDescription: 'Guest chapter', procrastinationReason: 'tiredness', recordedAt, ownerId: 'public_demo',
};
const attempt = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3302', entryId: guest.id,
  strategyCode: 'take_short_restorative_break', feedback: 'helped', feedbackRecordedAt: recordedAt,
};
const account = { ...guest, taskDescription: 'Account chapter', ownerId: 'account' };

beforeEach(() => {
  auth.getAuthSession.mockResolvedValue(null);
  localStorage.clear();
  localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify([guest]));
  localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify([attempt]));
});

function mockApi(deleteStatus = 204) {
  const deleteCall = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === 'DELETE' ? new Response(null, { status: deleteStatus }) : Response.json({ entries: [] }));
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/personal/entries') return Response.json({ entries: [account], attempts: [attempt] });
    if (init?.method === 'DELETE') return deleteCall(url, init);
    return Response.json({ entries: [] });
  }));
  return deleteCall;
}

async function openDelete() {
  const button = await screen.findByRole('button', { name: 'Delete entry' });
  fireEvent.click(button);
  return { button, dialog: within(screen.getByRole('dialog', { name: 'Delete this entry?' })) };
}

it('cancels safely, then deletes the guest entry and feedback from storage and insights', async () => {
  const deleteCall = mockApi();
  const { unmount } = render(<App />);
  const first = await openDelete();
  expect(first.dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  fireEvent.click(first.dialog.getByRole('button', { name: 'Cancel' }));
  expect(first.button).toHaveFocus();
  expect(localStorage.getItem(ATTEMPTS_STORAGE_KEY)).toBe(JSON.stringify([attempt]));
  expect(screen.getByRole('img', { name: 'Tiredness: 1 of 1 personal entries' })).toBeInTheDocument();

  const { dialog } = await openDelete();
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('You have no saved entries yet.')).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /Tiredness:/ })).not.toBeInTheDocument();
  expect(localStorage.getItem(ENTRIES_STORAGE_KEY)).toBe('[]');
  expect(localStorage.getItem(ATTEMPTS_STORAGE_KEY)).toBe('[]');
  expect(deleteCall).not.toHaveBeenCalled();
  unmount();
  render(<App />);
  expect(await screen.findByText('You have no saved entries yet.')).toBeInTheDocument();
});

it('keeps guest records when browser storage rejects the deletion', async () => {
  mockApi();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('unavailable'); });
  render(<App />);
  const { dialog } = await openDelete();
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent('Could not confirm deletion');
  expect(localStorage.getItem(ENTRIES_STORAGE_KEY)).toBe(JSON.stringify([guest]));
  expect(localStorage.getItem(ATTEMPTS_STORAGE_KEY)).toBe(JSON.stringify([attempt]));
});

it.each([204, 500])('keeps guest storage separate from account deletion (HTTP %s)', async status => {
  auth.getAuthSession.mockResolvedValue({ user: { id: 'account', email: 'reader@example.test' } });
  const deleteCall = mockApi(status);
  render(<App />);
  const { dialog } = await openDelete();
  expect(deleteCall).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
  if (status === 204) {
    expect(await screen.findByText('You have no saved entries yet.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Tiredness:/ })).not.toBeInTheDocument();
  } else {
    expect(await dialog.findByRole('alert')).toHaveTextContent('Could not confirm deletion');
    const entries = within(screen.getByRole('region', { name: 'My entries' }));
    expect(entries.getByRole('heading', { name: account.taskDescription })).toBeInTheDocument();
  }
  expect(deleteCall).toHaveBeenCalledExactlyOnceWith(`/api/personal/entries/${account.id}`, expect.objectContaining({ method: 'DELETE' }));
  expect(localStorage.getItem(ENTRIES_STORAGE_KEY)).toBe(JSON.stringify([guest]));
  expect(localStorage.getItem(ATTEMPTS_STORAGE_KEY)).toBe(JSON.stringify([attempt]));
});
