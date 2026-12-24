import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

/**
 * `transaction` is left out because Neon's HTTP driver throws when it is called, while the test
 * database would accept it.
 */
export type Database = Omit<PgDatabase<PgQueryResultHKT>, 'transaction'>;

let database: Database | undefined;

/** Connects on first use, so importing this module never needs a connection string. */
export function getDatabase(): Database {
  database ??= connectToNeon();
  return database;
}

/** Lets tests put a throwaway database behind the real handlers. */
export function replaceDatabase(replacement: Database) {
  database = replacement;
}

function connectToNeon(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return drizzle(neon(url));
}
