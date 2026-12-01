// Owns session state and authentication actions. The hook never reads or writes
// personal-data storage keys; guest and account data stay in separate modules.

import { useCallback, useEffect, useState } from 'react';
import { ApiRequestError } from './api-error.ts';
import {
  getAuthSession,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  signInEmail,
  signOutEmail,
  signUpEmail,
  type AuthUser,
  type EmailInput,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
} from './auth-api.ts';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';
export type AuthView = 'signIn' | 'register' | 'verify' | 'requestReset' | 'resetPassword';
export type AuthNoticeKey = 'checkEmail' | 'emailVerified' | 'resetLinkSent' | 'passwordReset';
export type AuthErrorKey =
  | 'invalidToken'
  | 'tokenExpired'
  | 'unverifiedEmail'
  | 'invalidCredentials'
  | 'userExists'
  | 'rateLimited'
  | 'sessionExpired'
  | 'genericError';

interface QueryState {
  view: AuthView;
  resetToken: string;
  notice: AuthNoticeKey | null;
  error: AuthErrorKey | null;
}

function readQueryState(): QueryState {
  const params = new URLSearchParams(window.location.search);
  const state: QueryState = {
    view: 'signIn',
    resetToken: '',
    notice: params.get('verified') === '1' && !params.has('error') ? 'emailVerified' : null,
    error: null,
  };

  const error = params.get('error');
  if (error === 'TOKEN_EXPIRED') state.error = 'tokenExpired';
  else if (error !== null) state.error = 'invalidToken';

  if (params.get('reset') === '1') {
    state.resetToken = params.get('token') ?? '';
    state.view = state.resetToken && !error ? 'resetPassword' : 'requestReset';
    if (!state.resetToken) state.error ??= 'invalidToken';
  }

  return state;
}

export function authErrorKey(error: unknown): AuthErrorKey {
  if (!(error instanceof ApiRequestError)) return 'genericError';
  if (error.status === 429) return 'rateLimited';
  switch (error.code) {
    case 'EMAIL_NOT_VERIFIED':
      return 'unverifiedEmail';
    case 'INVALID_EMAIL_OR_PASSWORD':
    case 'INVALID_PASSWORD':
      return 'invalidCredentials';
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'userExists';
    case 'INVALID_TOKEN':
      return 'invalidToken';
    case 'TOKEN_EXPIRED':
      return 'tokenExpired';
    case 'RATE_LIMITED':
    case 'TOO_MANY_REQUESTS':
      return 'rateLimited';
    case 'UNAUTHENTICATED':
      return 'sessionExpired';
    default:
      return 'genericError';
  }
}

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  view: AuthView;
  resetToken: string;
  notice: AuthNoticeKey | null;
  error: AuthErrorKey | null;
  setView: (view: AuthView) => void;
  signIn: (input: SignInInput) => Promise<boolean>;
  register: (input: SignUpInput) => Promise<boolean>;
  signOut: () => Promise<boolean>;
  resendVerification: (input: EmailInput) => Promise<boolean>;
  requestReset: (input: EmailInput) => Promise<boolean>;
  resetPassword: (input: ResetPasswordInput) => Promise<boolean>;
  expireSession: () => void;
}

export function useAuth(): AuthState {
  const [initial] = useState(readQueryState);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [view, setViewState] = useState<AuthView>(initial.view);
  const [resetToken, setResetToken] = useState(initial.resetToken);
  const [notice, setNotice] = useState<AuthNoticeKey | null>(initial.notice);
  const [error, setError] = useState<AuthErrorKey | null>(initial.error);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('verified') || url.searchParams.has('reset')) {
      for (const name of ['verified', 'reset', 'token', 'error']) url.searchParams.delete(name);
      window.history.replaceState(null, '', url);
    }
    const controller = new AbortController();
    getAuthSession(controller.signal)
      .then((session) => {
        if (controller.signal.aborted) return;
        setUser(session?.user ?? null);
        setStatus(session === null ? 'guest' : 'authenticated');
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('guest');
        setError(authErrorKey(cause));
      });
    return () => controller.abort();
  }, []);

  const setView = useCallback((next: AuthView) => {
    setViewState(next);
    setError(null);
  }, []);

  const run = useCallback(
    async <T>(action: Promise<T>, onSuccess: (result: T) => void): Promise<boolean> => {
      setError(null);
      setNotice(null);
      try {
        const result = await action;
        onSuccess(result);
        return true;
      } catch (cause) {
        const key = authErrorKey(cause);
        setError(key);
        if (key === 'unverifiedEmail') setViewState('verify');
        return false;
      }
    },
    [],
  );

  const signIn = useCallback(
    (input: SignInInput) =>
      run(signInEmail(input), (user) => {
        setUser(user);
        setStatus('authenticated');
        setNotice(null);
      }),
    [run],
  );

  const register = useCallback(
    (input: SignUpInput) =>
      run(signUpEmail(input), () => {
        setNotice('checkEmail');
        setView('verify');
      }),
    [run, setView],
  );

  const signOut = useCallback(
    () =>
      run(signOutEmail(), () => {
        setUser(null);
        setStatus('guest');
        setNotice(null);
        setView('signIn');
      }),
    [run, setView],
  );

  const resendVerification = useCallback(
    (input: EmailInput) =>
      run(sendVerificationEmail(input), () => {
        setNotice('checkEmail');
      }),
    [run],
  );

  const requestReset = useCallback(
    (input: EmailInput) =>
      run(requestPasswordReset(input), () => {
        setNotice('resetLinkSent');
      }),
    [run],
  );

  const resetPasswordAction = useCallback(
    (input: ResetPasswordInput) =>
      run(resetPassword(input), () => {
        setUser(null);
        setStatus('guest');
        setResetToken('');
        setNotice('passwordReset');
        setView('signIn');
      }),
    [run, setView],
  );

  const expireSession = useCallback(() => {
    setUser(null);
    setStatus('guest');
    setView('signIn');
    setError('sessionExpired');
  }, [setView]);

  return {
    status,
    user,
    view,
    resetToken,
    notice,
    error,
    setView,
    signIn,
    register,
    signOut,
    resendVerification,
    requestReset,
    resetPassword: resetPasswordAction,
    expireSession,
  };
}
