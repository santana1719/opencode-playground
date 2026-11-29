// Owns the light/dark preference. With no saved choice the system color scheme
// wins; an explicit toggle is persisted under a dedicated key. Index.html
// applies the same rule before paint so a reload does not flash the wrong theme.

import { useEffect, useState } from 'react';
import type { Theme } from './types.ts';

export const THEME_STORAGE_KEY = 'unstuck.theme.v1';

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  if (typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export interface ThemePreference {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export function useTheme(): ThemePreference {
  const [theme, setThemeState] = useState<Theme>(() => storedTheme() ?? systemTheme());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
  }, [theme]);

  function setTheme(next: Theme) {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Keep the theme for this session when storage is unavailable.
    }
  }

  return { theme, setTheme };
}
