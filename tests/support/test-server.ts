import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import path from 'node:path';

import { replaceDatabase } from '@/server/database';
import { replaceEmailSender, type Email } from '@/server/email';

import { startVercel } from './vercel';

const migrationsFolder = path.join(__dirname, '../../drizzle');

/**
 * The real server handlers in front of a throwaway Postgres database, built by the same migrations
 * as the deployed one. `fetch` stands in for the phone's network.
 */
export async function startTestServer() {
  const postgres = await startPostgres();
  const database = drizzle(postgres);
  await migrate(database, { migrationsFolder });
  // Neon's HTTP driver, which the deployed server uses, throws the same way.
  database.transaction = () => {
    throw new Error('No transactions support in neon-http driver');
  };
  replaceDatabase(database);

  const url = 'https://sundown.test';
  process.env.BETTER_AUTH_URL = url;
  process.env.BETTER_AUTH_SECRET = 'only-for-tests-and-long-enough-to-be-accepted';

  const emails: Email[] = [];
  replaceEmailSender({
    send: async (email) => {
      emails.push(email);
    },
  });

  const vercel = await startVercel();
  let network: 'online' | 'offline' | 'silent' = 'online';

  return {
    url,
    /** Every email the server has sent, oldest first. None of them leaves the test. */
    emails,
    fetch: async (input: string, init?: RequestInit, ip = '203.0.113.1'): Promise<Response> => {
      // The message React Native gives when there is no connection.
      if (network === 'offline') throw new TypeError('Network request failed');
      if (network === 'silent') return neverAnswer(init?.signal);
      return vercel.fetch(new Request(input, init), ip);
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
    stop: async () => {
      await vercel.stop();
      await postgres.close();
    },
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
