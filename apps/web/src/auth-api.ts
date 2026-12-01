import { createAuthClient } from 'better-auth/react';
import { ApiRequestError } from './api-error.ts';

// The browser origin is also the Vite proxy / production Express origin.
const client = createAuthClient({ baseURL: window.location.origin });
export type AuthUser = typeof client.$Infer.Session.user;
export interface EmailInput { email: string }
export interface SignInInput extends EmailInput { password: string }
export interface SignUpInput extends SignInInput { name: string }
export interface ResetPasswordInput { token: string; newPassword: string }

function unwrap<T>(result: {
  data: T;
  error: { status: number; code?: string; message?: string } | null;
}): T {
  if (result.error) {
    const { status, code, message } = result.error;
    throw new ApiRequestError(status, code ?? null, message ?? 'Authentication request failed.');
  }
  return result.data;
}

const verificationURL = () => new URL('/?verified=1', window.location.origin).href;

export async function getAuthSession(signal?: AbortSignal) {
  return unwrap(await client.getSession({ fetchOptions: { signal } }));
}
export async function signUpEmail(input: SignUpInput) {
  unwrap(await client.signUp.email({ ...input, callbackURL: verificationURL() }));
}
export async function signInEmail(input: SignInInput) {
  const result = unwrap(await client.signIn.email(input));
  if (!result?.user) throw new Error('Missing session user.');
  return result.user;
}
export async function signOutEmail() {
  unwrap(await client.signOut());
}
export async function sendVerificationEmail(input: EmailInput) {
  unwrap(await client.sendVerificationEmail({ ...input, callbackURL: verificationURL() }));
}
export async function requestPasswordReset(input: EmailInput) {
  unwrap(await client.requestPasswordReset({
    ...input, redirectTo: new URL('/?reset=1', window.location.origin).href,
  }));
}
export async function resetPassword(input: ResetPasswordInput) {
  unwrap(await client.resetPassword(input));
}
