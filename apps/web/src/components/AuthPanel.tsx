import { useEffect, useRef, useState, type FormEvent } from 'react';
import { translate } from '../i18n.ts';
import type { Locale } from '../types.ts';
import type { AuthState, AuthView } from '../use-auth.ts';

interface AuthPanelProps {
  auth: AuthState;
  onClose: () => void;
  locale?: Locale;
}

function StatusMessage({
  children,
  tone,
}: {
  children: string;
  tone: 'notice' | 'error';
}) {
  const classes =
    tone === 'error'
      ? 'border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200'
      : 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-400/40 dark:bg-brand-100/15 dark:text-brand-200';
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mt-4 rounded-xl border px-3.5 py-3 text-sm font-medium ${classes}`}
    >
      {children}
    </p>
  );
}

function ViewSwitch({
  label,
  question,
  view,
  auth,
}: {
  label: string;
  question?: string;
  view: AuthView;
  auth: AuthState;
}) {
  return (
    <p className="text-center text-sm text-slate-600 dark:text-slate-300">
      {question && <>{question}{' '}</>}
      <button
        type="button"
        aria-label={question ? `${question} ${label}` : undefined}
        onClick={() => auth.setView(view)}
        className={`rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-300 ${
          question
            ? 'font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200'
            : 'text-xs text-slate-600 hover:text-brand-700 dark:text-slate-300 dark:hover:text-brand-200'
        }`}
      >
        {label}
      </button>
    </p>
  );
}

export default function AuthPanel({ auth, onClose, locale = 'en' }: AuthPanelProps) {
  const t = translate(locale).auth;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pending, setPending] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    (element?.querySelector<HTMLInputElement>('input') ?? element?.querySelector('button'))?.focus();
  }, [auth.view]);

  async function submit(event: FormEvent<HTMLFormElement>, action: () => Promise<boolean>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      if (await action()) {
        setPassword('');
        setNewPassword('');
      }
    } finally {
      setPending(false);
    }
  }

  const noticeText =
    auth.notice === 'checkEmail'
      ? t.checkEmail
      : auth.notice === 'emailVerified'
        ? t.emailVerified
        : auth.notice === 'resetLinkSent'
          ? t.resetLinkSent
          : auth.notice === 'passwordReset'
            ? t.passwordReset
            : null;

  const viewTitle =
    auth.view === 'register'
      ? t.registerTitle
      : auth.view === 'verify'
        ? t.verifyTitle
        : auth.view === 'requestReset'
          ? t.requestResetTitle
          : auth.view === 'resetPassword'
            ? t.resetTitle
            : t.signInTitle;

  return (
    <dialog ref={dialog} aria-labelledby="auth-heading"
      onCancel={event => { event.preventDefault(); onClose(); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-[440px] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 text-ink shadow-panel backdrop:bg-slate-950/80 sm:p-6 dark:border-slate-600/70 dark:bg-slate-900 dark:shadow-none">
      <div className="flex items-center justify-between gap-4">
        <h2 id="auth-heading" className="text-base leading-snug font-semibold tracking-tight">{viewTitle}</h2>
        <button type="button" className="grid size-8 shrink-0 place-items-center rounded-lg text-lg leading-none text-slate-600 hover:bg-slate-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-ink dark:focus-visible:outline-brand-300" aria-label={t.close} onClick={onClose}>×</button>
      </div>

      {noticeText !== null && <StatusMessage tone="notice">{noticeText}</StatusMessage>}
      {auth.error !== null && (
        <StatusMessage tone="error">{t[auth.error]}</StatusMessage>
      )}

      <fieldset disabled={pending} aria-busy={pending} className="min-w-0">
      {auth.view === 'signIn' && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) =>
            void submit(event, async () => {
              const signedIn = await auth.signIn({ email, password });
              if (signedIn) onClose();
              return signedIn;
            })
          }
        >
          <div className="min-w-0">
            <label htmlFor="auth-email" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="form-field mt-2"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="auth-password" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.passwordLabel}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="form-field mt-2"
            />
          </div>
          <div className="grid justify-items-center gap-3">
            <button type="submit" disabled={pending} className="primary-button disabled:opacity-60">
              {t.signInAction}
            </button>
            <div className="space-y-1.5 pt-0.5">
              <ViewSwitch question={t.needAccount} label={t.registerLink} view="register" auth={auth} />
              <ViewSwitch label={t.forgotPassword} view="requestReset" auth={auth} />
            </div>
          </div>
        </form>
      )}

      {auth.view === 'register' && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) =>
            void submit(event, () => auth.register({ name, email, password }))
          }
        >
          <div className="min-w-0">
            <label htmlFor="auth-name" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.nameLabel}
            </label>
            <input
              id="auth-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="form-field mt-2"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="auth-email" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="form-field mt-2"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="auth-password" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.passwordLabel}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="form-field mt-2"
            />
          </div>
          <div className="grid justify-items-center gap-3">
            <button type="submit" disabled={pending} className="primary-button disabled:opacity-60">
              {t.createAccountAction}
            </button>
            <ViewSwitch question={t.haveAccount} label={t.signInAction} view="signIn" auth={auth} />
          </div>
        </form>
      )}

      {auth.view === 'verify' && (
        <form
          className="mt-4"
          onSubmit={(event) => void submit(event, () => auth.resendVerification({ email }))}
        >
          <label htmlFor="auth-email" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {t.emailLabel}
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="form-field mt-2"
          />
          <div className="mt-4 grid justify-items-center gap-3">
            <button type="submit" disabled={pending} className="primary-button disabled:opacity-60">
              {t.resendVerificationAction}
            </button>
            <ViewSwitch question={t.haveAccount} label={t.signInAction} view="signIn" auth={auth} />
          </div>
        </form>
      )}

      {auth.view === 'requestReset' && (
        <form
          className="mt-4"
          onSubmit={(event) => void submit(event, () => auth.requestReset({ email }))}
        >
          <label htmlFor="auth-email" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {t.emailLabel}
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="form-field mt-2"
          />
          <div className="mt-4 grid justify-items-center gap-3">
            <button type="submit" disabled={pending} className="primary-button disabled:opacity-60">
              {t.sendResetAction}
            </button>
            <ViewSwitch question={t.haveAccount} label={t.signInAction} view="signIn" auth={auth} />
          </div>
        </form>
      )}

      {auth.view === 'resetPassword' &&
        (auth.resetToken === '' ? (
          <StatusMessage tone="error">{t.invalidToken}</StatusMessage>
        ) : (
          <form
            className="mt-4"
            onSubmit={(event) =>
              void submit(event, () =>
                auth.resetPassword({ token: auth.resetToken, newPassword }),
              )
            }
          >
            <label htmlFor="auth-new-password" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.newPasswordLabel}
            </label>
            <input
              id="auth-new-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="form-field mt-2"
            />
            <div className="mt-4 grid justify-items-center">
              <button type="submit" disabled={pending} className="primary-button disabled:opacity-60">
                {t.resetAction}
              </button>
            </div>
          </form>
        ))}
      {auth.view === 'resetPassword' && <div className="mt-3"><ViewSwitch label={t.forgotPassword} view="requestReset" auth={auth} /></div>}
      </fieldset>
    </dialog>
  );
}
