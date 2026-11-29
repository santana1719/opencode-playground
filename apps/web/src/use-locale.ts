// Owns the selected UI language. English is the default; an explicit choice is
// persisted under a dedicated key and does not touch personal-data storage.

import { useEffect, useState } from 'react';
import type { Locale } from './types.ts';

export const LOCALE_STORAGE_KEY = 'unstuck.locale.v1';

function storedLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'ua' ? 'ua' : 'en';
  } catch {
    return 'en';
  }
}

export interface LocalePreference {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export function useLocale(): LocalePreference {
  const [locale, setLocaleState] = useState<Locale>(storedLocale);

  useEffect(() => {
    document.documentElement.lang = locale === 'ua' ? 'uk' : 'en';
  }, [locale]);

  function setLocale(next: Locale) {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Keep the selection for this session when storage is unavailable.
    }
  }

  return { locale, setLocale };
}
