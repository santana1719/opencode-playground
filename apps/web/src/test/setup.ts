// Runs before every frontend test file.
// Adds DOM matchers such as `toBeInTheDocument()` to Vitest's `expect`.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom does not implement the modal top layer.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
  document.documentElement.lang = 'en';
});
