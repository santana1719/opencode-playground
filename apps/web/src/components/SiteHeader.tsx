import { translate } from '../i18n.ts';
import type { Locale, Theme } from '../types.ts';

interface SiteHeaderProps {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

function ThemeIcon({ theme }: { theme: Theme }) {
  if (theme === 'dark') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-4 w-4"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a8.5 8.5 0 1 0 10.9 10.9Z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M15.7 4.3l-1.1 1.1M5.4 14.6l-1.1 1.1" />
    </svg>
  );
}

export default function SiteHeader({
  locale,
  onLocaleChange,
  theme,
  onThemeChange,
}: SiteHeaderProps) {
  const t = translate(locale);
  const languages: readonly Locale[] = ['en', 'ua'];
  const themes: readonly Theme[] = ['light', 'dark'];

  return (
    <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur-sm dark:border-slate-600/70 dark:bg-slate-950/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30 dark:shadow-brand-400/20"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              focusable="false"
            >
              <path d="M9 18h6m-5 3h4" />
              <path d="M12 2a7 7 0 0 0-4 12.7V18h8v-3.3A7 7 0 0 0 12 2Z" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-[0.18em] text-ink uppercase">UNSTUCK</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t.header.tagline}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex dark:border-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5 text-brand-600 dark:text-brand-300"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            {t.header.privateByDesign}
          </span>

          <div
            role="group"
            aria-label={t.header.language}
            className="inline-flex h-[34px] w-[92px] items-center gap-0 rounded-full border border-slate-200 bg-white p-[3px] shadow-sm dark:border-slate-600 dark:bg-slate-900/80"
          >
            {languages.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onLocaleChange(code)}
                aria-pressed={locale === code}
                title={code === 'en' ? t.header.english : t.header.ukrainian}
                className={`grid h-[26px] flex-1 place-items-center rounded-full text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 dark:focus-visible:ring-brand-400/45 ${
                  locale === code
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-brand-100/15 dark:hover:text-brand-200'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label={t.header.theme}
            className="inline-flex h-[34px] w-[92px] items-center gap-0 rounded-full border border-slate-200 bg-white p-[3px] shadow-sm dark:border-slate-600 dark:bg-slate-900/80"
          >
            {themes.map((option) => {
              const label = option === 'light' ? t.header.lightTheme : t.header.darkTheme;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onThemeChange(option)}
                  aria-label={label}
                  aria-pressed={theme === option}
                  title={label}
                  className={`grid h-[26px] flex-1 place-items-center rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 dark:focus-visible:ring-brand-400/45 ${
                    theme === option
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-500 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-brand-100/15 dark:hover:text-brand-200'
                  }`}
                >
                  <ThemeIcon theme={option} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
