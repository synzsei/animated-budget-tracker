import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/client';
import { emailOTPClient } from 'better-auth/client/plugins';

import {
  EmailNotConfirmedError,
  InvalidEmailError,
  PasswordLengthError,
  ServerFailedError,
  ServerUnreachableError,
  SignedOutError,
  TooManyTriesError,
  WrongCodeError,
  WrongEmailOrPasswordError,
} from './errors';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The phone's encrypted storage. It holds the session token. */
export type SecureStorage = Parameters<typeof expoClient>[0]['storage'];

export type Credentials = { email: string; password: string };

const timeoutMs = 10_000;

/** The only thing screens talk to. It hides how data is loaded and how the user is signed in. */
export function createDataLayer({
  serverUrl,
  fetch,
  secureStorage,
}: {
  serverUrl: string;
  fetch: Fetch;
  secureStorage: SecureStorage;
}) {
  const baseUrl = serverUrl.replace(/\/+$/, '');

  /** A Wi-Fi sign-in page can answer in the server's place, but not with JSON. */
  async function fetchFromServer(url: string, init?: RequestInit) {
    const response = await fetch(url, init);
    if (response.ok && !response.headers.get('content-type')?.includes('application/json')) {
      throw new ServerUnreachableError('Something else answered in place of the server');
    }
    return response;
  }

  const auth = createAuthClient({
    baseURL: baseUrl,
    plugins: [
      expoClient({ scheme: 'sundown', storagePrefix: 'sundown', storage: secureStorage }),
      emailOTPClient(),
    ],
    fetchOptions: {
      customFetchImpl: (url, init) => {
        // Expo Go would announce its own address here, which the deployed server doesn't trust.
        const headers = new Headers(init?.headers);
        headers.set('expo-origin', 'sundown://');
        return fetchFromServer(String(url), { ...init, headers });
      },
    },
  });

  /** Runs one exchange with the server, and gives up on it when it takes too long. */
  async function reach<Answer>(exchange: (signal: AbortSignal) => Promise<Answer>) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      return await exchange(abort.signal);
    } catch (cause) {
      if (cause instanceof ServerFailedError || cause instanceof SignedOutError) throw cause;
      throw new ServerUnreachableError('The server could not be reached', { cause });
    } finally {
      clearTimeout(timer);
    }
  }

  function get(path: string) {
    return reach(async (signal) => {
      const cookie = await auth.getCookie();
      const response = await fetchFromServer(baseUrl + path, {
        signal,
        headers: { cookie },
        credentials: 'omit',
      });
      if (response.status === 401) throw new SignedOutError('The session has ended');
      if (!response.ok) throw new ServerFailedError(`The server answered ${response.status}`);
      return await response.json();
    });
  }

  type AuthAnswer<Data> = {
    data: Data | null;
    error: { status: number; code?: string } | null;
  };

  /** Runs a request to the server's sign-in endpoints and turns a refusal into its own error. */
  async function askAuth<Data>(
    request: (options: { signal: AbortSignal }) => Promise<AuthAnswer<Data>>,
  ): Promise<Data> {
    const { data, error } = await reach((signal) => request({ signal }));
    if (error) throw refusal(error);
    return data as Data;
  }

  let renewal: { abort: AbortController; done: Promise<void> } | undefined;

  return {
    /** Looks only at the phone, so it also works without a connection. */
    async isSignedIn(): Promise<boolean> {
      // Storage that can't be read, after restoring a backup for example, has no session to offer.
      const cookie = await auth.getCookie().catch(() => '');
      return cookie.includes('session_token');
    },

    /** Emails a code to the address. The account can't be used until the code is entered. */
    async signUp({ email, password }: Credentials) {
      await askAuth((options) => auth.signUp.email({ email, password, name: '' }, options));
    },

    /** Emails a new code. Earlier ones stop working. */
    async requestCode(email: string) {
      await askAuth((options) =>
        auth.emailOtp.sendVerificationOtp({ email, type: 'email-verification' }, options),
      );
    },

    /** Finishes signing up, and signs in. */
    async confirmEmail({ email, password, code }: Credentials & { code: string }) {
      try {
        const answer = await askAuth<{ signedIn: boolean }>((options) =>
          auth.$fetch('/confirm-email', {
            method: 'POST',
            body: { email, password, code },
            ...options,
          }),
        );
        if (answer.signedIn) return;
      } catch (error) {
        if (!(error instanceof WrongCodeError)) throw error;
        // The code may have worked a moment ago, with the answer lost on the way.
        await this.signIn({ email, password }).catch(() => {
          throw error;
        });
        return;
      }
      // The address was confirmed before, so only its own password opens the account.
      await this.signIn({ email, password });
    },

    async signIn({ email, password }: Credentials) {
      await askAuth((options) => auth.signIn.email({ email, password }, options));
    },

    /**
     * Clears this phone whatever the server answers. A session that the server doesn't hear about
     * can't be used any more, because only the phone held the signed token.
     */
    async signOut() {
      // An answer that arrives after the phone is cleared would put the user's data back.
      renewal?.abort.abort();
      await renewal?.done;
      await askAuth((options) => auth.signOut({ fetchOptions: options })).catch(() => {});
    },

    /** Call this when the app opens. It moves the end of the session further away. */
    async renewSession() {
      const abort = new AbortController();
      const renewed = askAuth(({ signal }) => {
        signal.addEventListener('abort', () => abort.abort());
        return auth.getSession({ fetchOptions: { signal: abort.signal } });
      });
      renewal = { abort, done: renewed.then(() => {}, () => {}) };
      await renewed;
    },

    async loadGreeting(): Promise<string> {
      const { message } = await get('/api/greeting');
      return message;
    },
  };
}

function refusal({ status, code }: { status: number; code?: string }): Error {
  if (status === 429) return new TooManyTriesError();
  switch (code) {
    case 'INVALID_EMAIL':
    case 'VALIDATION_ERROR':
      return new InvalidEmailError();
    case 'PASSWORD_TOO_SHORT':
    case 'PASSWORD_TOO_LONG':
      return new PasswordLengthError();
    case 'INVALID_EMAIL_OR_PASSWORD':
      return new WrongEmailOrPasswordError();
    case 'EMAIL_NOT_VERIFIED':
      return new EmailNotConfirmedError();
    case 'INVALID_CODE':
      return new WrongCodeError();
    default:
      return new ServerFailedError(`The server answered ${status} ${code ?? ''}`);
  }
}
