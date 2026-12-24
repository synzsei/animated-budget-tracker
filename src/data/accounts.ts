import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/client';

import { RefusedError, ServerFailedError, type RefusalReason } from './errors';
import type { ServerConnection } from './server-connection';

/** Encrypted storage that other apps can't read. `expo-secure-store` fits. */
export type SecureStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

export type Account = { email: string };

export const minPasswordLength = 8;

const scheme = 'sundown';
const storagePrefix = 'sundown';
const accountKey = `${storagePrefix}_account`;
/** Where Better Auth's Expo plugin keeps the session token. */
const cookieKey = `${storagePrefix}_cookie`;

const refusals: Record<string, RefusalReason> = {
  INVALID_EMAIL: 'invalid-email',
  VALIDATION_ERROR: 'invalid-email',
  PASSWORD_TOO_SHORT: 'password-too-short',
  PASSWORD_TOO_LONG: 'password-too-long',
  INVALID_EMAIL_OR_PASSWORD: 'wrong-password',
  EMAIL_NOT_VERIFIED: 'email-not-confirmed',
  INVALID_OTP: 'wrong-code',
  OTP_EXPIRED: 'wrong-code',
  TOO_MANY_ATTEMPTS: 'wrong-code',
};

/** Signing up, in and out. The session token never leaves this module and secure storage. */
export function createAccounts({
  server,
  secureStorage,
}: {
  server: ServerConnection;
  secureStorage: SecureStorage;
}) {
  const auth = createAuthClient({
    baseURL: server.baseUrl,
    fetchOptions: { customFetchImpl: (url, init) => server.fetch(String(url), init) },
    plugins: [expoClient({ scheme, storagePrefix, storage: secureStorage, disableCache: true })],
  });

  async function post(path: string, body: object) {
    const { data, error } = await server.reach((signal) =>
      auth.$fetch<{ user?: Account }>(path, { method: 'POST', body, signal }),
    );
    if (!error) return data;
    if (error.status === 429) throw new RefusedError('too-many-requests');
    const reason = refusals[(error as { code?: string }).code ?? ''];
    if (reason) throw new RefusedError(reason);
    throw new ServerFailedError(`The server answered ${error.status}`);
  }

  async function keepAccount(user: Account | undefined) {
    if (!user) throw new ServerFailedError('The server did not say who signed in');
    await secureStorage.setItemAsync(accountKey, JSON.stringify({ email: user.email }));
  }

  async function loadAccount(): Promise<Account | null> {
    const stored = await secureStorage.getItemAsync(accountKey);
    return stored ? JSON.parse(stored) : null;
  }

  async function forgetAccount() {
    await secureStorage.deleteItemAsync(accountKey);
    await secureStorage.deleteItemAsync(cookieKey);
  }

  /** What a request needs to be answered as the signed-in user. */
  async function sessionHeaders(): Promise<Record<string, string>> {
    return { cookie: await auth.getCookie() };
  }

  return {
    sessionHeaders,

    /** Who is signed in on this phone, or null. It answers at once, without a connection. */
    loadAccount,

    /**
     * Like `loadAccount`, but asks the server whether the session still holds, and extends it.
     * Without an answer from the server nobody is signed out.
     */
    async checkSession(): Promise<Account | null> {
      const account = await loadAccount();
      if (!account) return null;
      const { data, error } = await server
        .reach((signal) => auth.$fetch<object | null>('/get-session', { signal }))
        .catch((cause: Error) => ({ data: null, error: cause }));
      if (error || data) return account;
      await forgetAccount();
      return null;
    },

    /** Creates an account that can't be used yet, and has a code sent to the address. */
    async signUp({ email, password }: { email: string; password: string }) {
      // The server refuses these as well, but only a few sign-ups a minute are allowed.
      if (password.length < minPasswordLength) throw new RefusedError('password-too-short');
      await post('/sign-up/email', { name: '', email: email.trim(), password });
    },

    /** Enters the code that was sent to the address, which also signs in. */
    async confirmEmail({
      email,
      password,
      code,
    }: {
      email: string;
      password: string;
      code: string;
    }) {
      const answer = await post('/email-otp/verify-email', {
        email: email.trim(),
        password,
        otp: code.trim(),
      });
      await keepAccount(answer?.user);
    },

    async signIn({ email, password }: { email: string; password: string }) {
      const answer = await post('/sign-in/email', { email: email.trim(), password });
      await keepAccount(answer?.user);
    },

    /** Has another code sent. It says nothing when the address has no account waiting for one. */
    async requestNewCode(email: string) {
      await post('/email-otp/send-verification-otp', {
        email: email.trim(),
        type: 'email-verification',
      });
    },

    /**
     * Ends the session and removes everything from the phone. It needs a connection: a session
     * can't be ended without one, and once the token is gone the phone couldn't end it later.
     */
    async signOut() {
      // The Expo plugin removes the token before it sends the request, so this goes around it.
      await server.request('/api/auth/sign-out', {
        method: 'POST',
        headers: {
          ...(await sessionHeaders()),
          'content-type': 'application/json',
          'expo-origin': `${scheme}://`,
        },
        body: '{}',
      });
      await forgetAccount();
    },
  };
}
