// Display-only formatting. Stored timestamps remain ISO 8601 UTC strings and
// every <time dateTime> keeps the exact stored value. Only the visible label
// follows the selected locale; UTC keeps the instant identical everywhere.

import type { Locale } from './types.ts';

const intlLocale: Record<Locale, string> = { en: 'en-GB', ua: 'uk-UA' };

const formatters: Record<
  Locale,
  { date: Intl.DateTimeFormat; dateTime: Intl.DateTimeFormat }
> = {
  en: {
    date: new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    dateTime: new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }),
  },
  ua: {
    date: new Intl.DateTimeFormat(intlLocale.ua, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    dateTime: new Intl.DateTimeFormat(intlLocale.ua, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }),
  },
};

export function formatDate(iso: string, locale: Locale = 'en'): string {
  return formatters[locale].date.format(new Date(iso));
}

export function formatDateTime(iso: string, locale: Locale = 'en'): string {
  return `${formatters[locale].dateTime.format(new Date(iso))} UTC`;
}
