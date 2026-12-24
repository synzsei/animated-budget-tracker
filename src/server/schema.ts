import { bigint, boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/** One row, read by the app to prove that phone, server and database are connected. */
export const greetings = pgTable('greetings', {
  id: integer().primaryKey(),
  message: text().notNull(),
});

const time = () => timestamp({ withTimezone: true });

// The tables below belong to Better Auth, which decides their columns. Its names for them are in
// `src/server/auth.ts`.

export const users = pgTable('users', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull(),
  image: text(),
  createdAt: time().notNull(),
  updatedAt: time().notNull(),
});

const ownerId = () =>
  text()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const sessions = pgTable(
  'sessions',
  {
    id: text().primaryKey(),
    userId: ownerId(),
    token: text().notNull().unique(),
    expiresAt: time().notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: time().notNull(),
    updatedAt: time().notNull(),
  },
  (table) => [index().on(table.userId)],
);

/** One way of signing in to a user's account, such as their password. */
export const signInMethods = pgTable(
  'sign_in_methods',
  {
    id: text().primaryKey(),
    userId: ownerId(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    /** Hashed. */
    password: text(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: time(),
    refreshTokenExpiresAt: time(),
    scope: text(),
    createdAt: time().notNull(),
    updatedAt: time().notNull(),
  },
  (table) => [index().on(table.userId)],
);

/** Codes that were emailed and not used yet. */
export const verifications = pgTable(
  'verifications',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: time().notNull(),
    createdAt: time().notNull(),
    updatedAt: time().notNull(),
  },
  (table) => [index().on(table.identifier)],
);

/** How often each address has called each sensitive endpoint lately. */
export const rateLimits = pgTable('rate_limits', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: 'number' }).notNull(),
});
