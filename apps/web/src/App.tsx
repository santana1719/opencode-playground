import { useState } from 'react';
import BasicInsights from './components/BasicInsights.tsx';
import AuthPanel from './components/AuthPanel.tsx';
import GuestImportPanel from './components/GuestImportPanel.tsx';
import DemoDataSection from './components/DemoDataSection.tsx';
import MyEntriesSection from './components/MyEntriesSection.tsx';
import SiteHeader from './components/SiteHeader.tsx';
import { translate } from './i18n.ts';
import { useDemoData, type DemoDataState } from './use-demo-data.ts';
import { useAuth } from './use-auth.ts';
import { useAccountData } from './use-account-data.ts';
import type { Locale, PersonalDataState } from './types.ts';
import { useLocale } from './use-locale.ts';
import { usePersonalData } from './use-personal-data.ts';
import { useTheme } from './use-theme.ts';

export default function App() {
  const personalData = usePersonalData();
  const auth = useAuth();
  const [authOpen, setAuthOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has('verified') || params.has('reset');
  });
  const [signingOut, setSigningOut] = useState(false);
  const [reload, setReload] = useState(0);
  const { locale, setLocale } = useLocale();
  const demoData = useDemoData(locale);
  const { theme, setTheme } = useTheme();
  const t = translate(locale);

  return (
    <div className="min-h-screen">
      <SiteHeader
        locale={locale}
        auth={auth.status === 'loading' ? undefined : auth.user ? {
          email: auth.user.email,
          signingOut,
          onSignOut: async () => {
            setSigningOut(true);
            try { await auth.signOut(); } finally { setSigningOut(false); }
          },
        } : {
          onOpen: (view) => { auth.setView(view); setAuthOpen(true); },
        }}
        onLocaleChange={setLocale}
        theme={theme}
        modeLabel={auth.user ? t.auth.accountHeading : auth.status === 'loading' ? t.auth.verifyingSession : undefined}
        onThemeChange={setTheme}
      />

      <main className="mx-auto max-w-7xl px-4 pt-6 pb-12 sm:px-6 sm:pt-8 lg:px-8">
        <section aria-labelledby="page-title" className="max-w-3xl min-w-0">
          <p className="inline-flex max-w-full items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100 dark:bg-brand-100/10 dark:text-brand-200 dark:ring-brand-400/30 [overflow-wrap:anywhere]">
            {t.hero.badge}
          </p>
          <h1
            id="page-title"
            className="mt-3 text-[1.65rem] leading-tight font-bold tracking-tight text-balance break-words [overflow-wrap:anywhere] sm:text-3xl sm:leading-tight lg:text-4xl"
          >
            {t.hero.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300 [overflow-wrap:anywhere]">
            {t.hero.description}
          </p>
        </section>

        <ol className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {t.steps.map((step) => (
            <li
              key={step.number}
              className="rounded-xl border border-slate-200/70 bg-white/70 p-3 shadow-sm dark:border-slate-600/70 dark:bg-slate-900/60"
            >
              <span className="text-xs font-bold tabular-nums text-brand-600 dark:text-brand-300">
                {step.number}
              </span>
              <h2 className="mt-1 text-sm font-semibold text-ink">{step.title}</h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {step.description}
              </p>
            </li>
          ))}
        </ol>

        {authOpen && auth.status !== 'loading' && (!auth.user || auth.view === 'resetPassword') ? (
          <AuthPanel auth={auth} locale={locale} onClose={() => setAuthOpen(false)} />
        ) : auth.error && (
          <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{t.auth[auth.error]}</p>
        )}
        {auth.user && personalData.entries.length > 0 && (
          <GuestImportPanel key={auth.user.id} locale={locale}
            entries={personalData.entries} attempts={personalData.attempts}
            onImported={() => setReload(value => value + 1)} onSessionExpired={auth.expireSession} />
        )}
        {auth.user ? (
          <AccountDashboard key={`${auth.user.id}:${reload}`} locale={locale} demoData={demoData}
            expire={auth.expireSession} retry={() => setReload(value => value + 1)} />
        ) : auth.status === 'guest' ? (
          <Dashboard locale={locale} demoData={demoData} personalData={personalData} />
        ) : <DemoDataSection state={demoData} locale={locale} />}
      </main>
      <footer className="border-t border-slate-200/70 bg-white/50 dark:border-slate-600/70 dark:bg-slate-950/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 dark:text-slate-400 sm:px-6 lg:px-8">
          <p className="font-semibold tracking-wide text-slate-600 dark:text-slate-300">UNSTUCK</p>
          <p>{t.footer.note}</p>
        </div>
      </footer>
    </div>
  );
}

interface DashboardProps {
  locale: Locale;
  demoData: DemoDataState;
}

function AccountDashboard({ expire, retry, ...props }: DashboardProps & {
  expire: () => void;
  retry: () => void;
}) {
  const data = useAccountData(expire);
  const t = translate(props.locale);
  if (data.status !== 'ready') return (
    <div className="mt-5 space-y-5">
      <section className="panel p-5" aria-label={t.myEntries.heading}>
        {data.status === 'loading' ? <p role="status">{t.auth.accountLoading}</p> : <>
          <p role="alert">{t.auth.accountLoadError}</p>
          <button onClick={retry} className="secondary-button mt-3">{t.auth.retry}</button>
        </>}
      </section>
      <DemoDataSection state={props.demoData} locale={props.locale} />
    </div>
  );
  return <Dashboard {...props} personalData={data} account />;
}

function Dashboard({ locale, demoData, personalData, account }: DashboardProps & {
  personalData: PersonalDataState;
  account?: boolean;
}) {
  const t = translate(locale);
  return (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {personalData.error && <p role="alert" className="panel p-4">{t.auth[personalData.error]}</p>}
            <fieldset disabled={personalData.saving} aria-busy={personalData.saving} className="min-w-0">
            <MyEntriesSection
              description={account ? t.auth.accountHint : undefined}
              entries={personalData.entries}
              attempts={personalData.attempts}
              warnings={personalData.warnings}
              locale={locale}
               onAddEntry={personalData.addEntry}
               onDeleteEntry={personalData.deleteEntry}
              onGetStrategy={personalData.addStrategyAttempt}
              onRecordFeedback={personalData.recordFeedback}
            />
            </fieldset>
            <DemoDataSection state={demoData} locale={locale} />
          </div>
          <div className="min-w-0 space-y-5">
            <BasicInsights entries={personalData.entries} locale={locale} />
            {!account && <section
              aria-labelledby="privacy-heading"
              className="panel p-5 sm:p-6"
            >
              <h2 id="privacy-heading" className="text-lg font-bold tracking-tight">
                {t.privacy.heading}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                {t.privacy.description}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                {t.privacy.bullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="m4 10 4 4 8-8" />
                    </svg>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>}
          </div>
        </div>
  );
}
