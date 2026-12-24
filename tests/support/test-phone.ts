import { createDataLayer } from '@/data/data-layer';

import type { TestServer } from './test-server';

/** A phone on its own network, with secure storage that outlives the app. */
export function createTestPhone(server: TestServer) {
  const stored = new Map<string, string>();
  const fetch = server.joinNetwork();
  const readAsync = async (key: string) => stored.get(key) ?? null;

  return {
    fetch,
    /** Starts the app. Whatever an earlier run left in secure storage is still there. */
    openApp: ({ serverUrl = server.url, answer = fetch, getItemAsync = readAsync } = {}) =>
      createDataLayer({
        serverUrl,
        fetch: answer,
        secureStorage: {
          getItem: (key) => stored.get(key) ?? null,
          setItem: (key, value) => void stored.set(key, value),
          getItemAsync,
          setItemAsync: async (key, value) => void stored.set(key, value),
        },
      }),
    everythingStored: () => [...stored.values()].join('\n'),
  };
}

/** A phone whose owner has signed up, confirmed their email and is signed in. */
export async function createSignedInPhone(server: TestServer, email: string) {
  const phone = createTestPhone(server);
  const data = phone.openApp();
  const password = 'correct horse battery';
  await data.signUp({ email, password });
  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });
  return { ...phone, data, email, password };
}
