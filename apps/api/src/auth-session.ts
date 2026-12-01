// Brings a Better Auth session into Express routes without exposing the whole
// auth instance to personal-data handlers.

import type { Auth } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';

export interface AuthSession {
  user: {
    id: string;
  };
}

export interface AuthSessionReader {
  getSession(headers: Headers): Promise<AuthSession | null>;
}

export function createAuthSessionReader(auth: Auth): AuthSessionReader {
  return {
    async getSession(headers: Headers): Promise<AuthSession | null> {
      const session = await auth.api.getSession({ headers });
      return session === null ? null : { user: { id: session.user.id } };
    },
  };
}

export function readNodeHeaders(request: {
  headers: Parameters<typeof fromNodeHeaders>[0];
}): Headers {
  return fromNodeHeaders(request.headers);
}
