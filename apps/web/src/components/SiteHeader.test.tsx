import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import SiteHeader from './SiteHeader.tsx';

it('only calls the preference handlers for inactive segments', () => {
  const onLocaleChange = vi.fn();
  const onThemeChange = vi.fn();
  render(<SiteHeader locale="en" theme="light" {...{ onLocaleChange, onThemeChange }} />);
  fireEvent.click(screen.getByRole('button', { name: 'EN' }));
  fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));
  expect(onLocaleChange).not.toHaveBeenCalled();
  expect(onThemeChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'UA' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
  expect(onLocaleChange).toHaveBeenCalledExactlyOnceWith('ua');
  expect(onThemeChange).toHaveBeenCalledExactlyOnceWith('dark');
});
