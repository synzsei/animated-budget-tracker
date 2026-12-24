import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import path from 'node:path';

import { replaceDatabase } from '@/server/database';
import { replaceEmailSender, type Email } from '@/server/email';

import { createHostingHandler } from './hosting';

const migrationsFolder = path.join(__dirname, '../../drizzle');

const host = 'sundown.test';

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * The real server handlers in front of a throwaway Postgres database, built by the same migrations
 * as the deployed one, with emails kept instead of sent. `fetch` stands in for the phone's network.
 */
export async function startTestServer() {
  const postgres = await startPostgres();
  const database = drizzle(postgres);
  await migrate(database, { migrationsFolder });
  replaceDatabase(database);

  const emails: Email[] = [];
  replaceEmailSender({ send: async (email) => void emails.push(email) });
  process.env.BETTER_AUTH_SECRET = 'only-for-tests-and-long-enough-to-be-accepted';
  // Vercel tells the server which address it answers at.
  process.env.VERCEL_URL = host;

  const handle = createHostingHandler();
  let network: 'online' | 'offline' | 'silent' = 'online';
  let networksJoined = 0;

  /** Each network has its own internet address, which the host passes on and rate limits count by. */
  function joinNetwork(): Fetch {
    const address = `203.0.113.${++networksJoined}`;
    return async (input, init) => {
      // The message React Native gives when there is no connection.
      if (network === 'offline') throw new TypeError('Network request failed');
      if (network === 'silent') return neverAnswer(init?.signal);
      const request = new Request(input, init);
      request.headers.set('x-forwarded-for', address);
      return handle(request);
    };
  }

  return {
    url: `https://${host}`,
    fetch: joinNetwork(),
    joinNetwork,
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
    emailsTo: (address: string) => emails.filter((email) => email.to === address),
    /** The code in the newest email to this address. */
    codeSentTo(address: string): string {
      const code = this.emailsTo(address).at(-1)?.text.match(/\b\d{6}\b/)?.[0];
      if (!code) throw new Error(`No code was sent to ${address}`);
      return code;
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
