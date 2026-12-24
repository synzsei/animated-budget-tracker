import { createDataLayer } from '@/data/data-layer';

import type { TestServer } from './test-server';

/** A phone on its own network, with secure storage that outlives the app. */
export function createTestPhone(server: TestServer) {
  const secureStorage = new Map<string, string>();
  const fetch = server.joinNetwork();

  return {
    /** Starts the app. Whatever an earlier run left in secure storage is still there. */
    openApp: ({ serverUrl = server.url, answer = fetch } = {}) =>
      createDataLayer({
        serverUrl,
        fetch: answer,
        secureStorage: {
          getItem: (key) => secureStorage.get(key) ?? null,
          setItem: (key, value) => void secureStorage.set(key, value),
          getItemAsync: async (key) => secureStorage.get(key) ?? null,
          setItemAsync: async (key, value) => void secureStorage.set(key, value),
        },
      }),
    everythingStored: () => [...secureStorage.values()].join('\n'),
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
