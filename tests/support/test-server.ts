import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import path from 'node:path';

import { replaceDatabase } from '@/server/database';

import { createHostingHandler } from './expo-hosting';

const migrationsFolder = path.join(__dirname, '../../drizzle');

/**
 * The real server handlers in front of a throwaway Postgres database, built by the same migrations
 * as the deployed one. `fetch` stands in for the phone's network.
 */
export async function startTestServer() {
  const postgres = await startPostgres();
  const database = drizzle(postgres);
  await migrate(database, { migrationsFolder });
  replaceDatabase(database);

  const handle = createHostingHandler();
  let network: 'online' | 'offline' | 'silent' = 'online';

  return {
    url: 'https://sundown.test',
    fetch: async (input: string, init?: RequestInit): Promise<Response> => {
      // The message React Native gives when there is no connection.
      if (network === 'offline') throw new TypeError('Network request failed');
      if (network === 'silent') return neverAnswer(init?.signal);
      return handle(new Request(input, init));
    },
    goOnline: () => {
      network = 'online';
    },
    goOffline: () => {
      network = 'offline';
    },
    /** Requests leave the phone but nothing comes back, as on a poor connection. */
    stopAnswering: () => {
      network = 'silent';
    },
    stop: () => postgres.close(),
  };
}

/** Like a real request, it only ends when the caller gives up on it. */
function neverAnswer(signal?: AbortSignal | null): Promise<never> {
  return new Promise((_, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('Aborted')));
  });
}

/**
 * React Native's test environment defines `window`, which makes PGlite load its files as a browser
 * would. Hiding it while Postgres starts lets PGlite see that it is running in Node.
 */
async function startPostgres() {
  const { window } = globalThis;
  Reflect.deleteProperty(globalThis, 'window');
  try {
    return await PGlite.create();
  } finally {
    globalThis.window = window;
  }
}

export type TestServer = Awaited<ReturnType<typeof startTestServer>>;
