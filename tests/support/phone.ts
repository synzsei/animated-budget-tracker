import { createDataLayer } from '@/data/data-layer';

import type { TestServer } from './test-server';

let phones = 0;

/** A phone with secure storage and an internet address of its own. */
export function createPhone(server: TestServer) {
  const ip = `192.0.2.${++phones}`;
  /** What is in the phone's secure storage. */
  const stored = new Map<string, string>();
  const secureStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    getItemAsync: async (key: string) => stored.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void stored.set(key, value),
    deleteItemAsync: async (key: string) => void stored.delete(key),
  };

  return {
    stored,
    secureStorage,
    /** Starts the app. Doing it again is closing and reopening it: only the storage survives. */
    openApp: (changes: Partial<Parameters<typeof createDataLayer>[0]> = {}) =>
      createDataLayer({
        serverUrl: server.url,
        secureStorage,
        fetch: (url, init) => server.fetch(url, init, ip),
        ...changes,
      }),
  };
}

/** The code in the last email to an address. */
export function lastCodeTo(server: TestServer, address: string): string {
  const email = server.emails.filter(({ to }) => to === address).at(-1);
  const code = email?.text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error(`No code was sent to ${address}`);
  return code;
}

/** A code that is certainly not the one that was sent. */
export const otherThan = (code: string) => (code === '000000' ? '111111' : '000000');

export const password = 'correct horse battery';

/** Signs up on a phone and enters the code, as a new user would. */
export async function signUpOn(
  phone: ReturnType<typeof createPhone>,
  server: TestServer,
  email: string,
) {
  const data = phone.openApp();
  await data.signUp({ email, password });
  await data.confirmEmail({ email, password, code: lastCodeTo(server, email) });
  return data;
}
