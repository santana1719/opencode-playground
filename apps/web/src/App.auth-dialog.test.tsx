import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App.tsx';

vi.mock('./auth-api.ts', () => ({ getAuthSession: async () => null }));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ entries: [] })));
});
afterEach(() => window.history.replaceState(null, '', '/'));

it('opens distinct modes from the header, focuses the fields and restores focus on close', async () => {
  render(<App />);
  const signIn = await screen.findByRole('button', { name: 'Sign in' });
  const signUp = screen.getByRole('button', { name: 'Sign up' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(within(screen.getByRole('banner')).queryByText('Guest mode')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Record entry' })).toBeEnabled();
  signUp.focus();
  fireEvent.click(signUp);
  const registration = screen.getByRole('dialog', { name: 'Create an account' });
  expect(within(registration).getByLabelText('Name')).toHaveFocus();
  fireEvent.click(within(registration).getByRole('button', { name: 'Close authentication dialog' }));
  expect(signUp).toHaveFocus();
  signIn.focus();
  fireEvent.click(signIn);
  const login = screen.getByRole('dialog', { name: 'Sign in to your account' });
  expect(within(login).getByLabelText('Email')).toHaveFocus();
  fireEvent.click(within(login).getByRole('button', { name: 'Forgot password?' }));
  expect(screen.getByRole('dialog', { name: 'Reset your password' })).toBeInTheDocument();
  fireEvent(login, new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(signIn).toHaveFocus();
});

it.each([
  ['?reset=1&token=test', 'Choose a new password', 'New password'],
  ['?verified=1', 'Sign in to your account', 'Email'],
])('opens email callback %s directly in the dialog', async (query, title, label) => {
  window.history.replaceState(null, '', query);
  render(<App />);
  const dialog = await screen.findByRole('dialog', { name: title });
  expect(within(dialog).getByLabelText(label)).toHaveFocus();
  expect(window.location.search).toBe('');
});
