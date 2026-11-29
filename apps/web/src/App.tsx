import BasicInsights from './components/BasicInsights.tsx';
import DemoDataSection from './components/DemoDataSection.tsx';
import MyEntriesSection from './components/MyEntriesSection.tsx';
import { useDemoData } from './use-demo-data.ts';
import { usePersonalData } from './use-personal-data.ts';

const steps = [
  { number: '01', title: 'Record', description: 'Name the task and what is holding you back.' },
  { number: '02', title: 'Get a strategy', description: 'Receive one small, practical next step.' },
  { number: '03', title: 'Reflect', description: 'Tell us whether that step actually helped.' },
  { number: '04', title: 'Spot patterns', description: 'See which reasons keep coming back.' },
];

export default function App() {
  const personalData = usePersonalData();
  const demoData = useDemoData();

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30"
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
              <p className="text-sm font-extrabold tracking-[0.18em] text-ink uppercase">
                UNSTUCK
              </p>
              <p className="truncate text-xs text-slate-500">
                Self-reflection, one small step at a time
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:inline-flex">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5 text-brand-600"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            Private by design
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:px-8">
        <section aria-labelledby="page-title" className="max-w-3xl">
          <p className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
            A clearer way to begin
          </p>
          <h1
            id="page-title"
            className="mt-5 text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl"
          >
            Understand what keeps you from starting
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
            UNSTUCK helps you name the reason behind a postponed task, find one manageable next
            step, and notice the patterns that keep showing up. Your entries stay in this browser —
            nothing personal is sent anywhere.
          </p>
        </section>

        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <li
              key={step.number}
              className="rounded-xl border border-slate-200/70 bg-white/70 p-4 shadow-sm"
            >
              <span className="text-xs font-bold tabular-nums text-brand-600">{step.number}</span>
              <h2 className="mt-1.5 text-sm font-semibold text-ink">{step.title}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">{step.description}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            <MyEntriesSection
              entries={personalData.entries}
              attempts={personalData.attempts}
              warnings={personalData.warnings}
              onAddEntry={personalData.addEntry}
              onGetStrategy={personalData.addStrategyAttempt}
              onRecordFeedback={personalData.recordFeedback}
            />
            <DemoDataSection state={demoData} />
          </div>
          <div className="min-w-0 space-y-6">
            <BasicInsights entries={personalData.entries} />
            <section aria-labelledby="privacy-heading" className="panel p-5 sm:p-6">
              <h2 id="privacy-heading" className="text-lg font-bold tracking-tight">
                Your space stays yours
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Personal Procrastination Entries, Strategy Attempts and feedback are saved only in
                this browser. Demo Data is fictional and read-only.
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {['No account or sign-in required', 'Nothing personal leaves your device', 'Entries survive a page refresh'].map(
                  (item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path d="m4 10 4 4 8-8" />
                      </svg>
                      <span>{item}</span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:px-6 lg:px-8">
          <p className="font-semibold tracking-wide text-slate-600">UNSTUCK</p>
          <p>A small step is still a step.</p>
        </div>
      </footer>
    </div>
  );
}
