import { integer, pgTable, text } from 'drizzle-orm/pg-core';

/** One row, read by the app to prove that phone, server and database are connected. */
export const greetings = pgTable('greetings', {
  id: integer().primaryKey(),
  message: text().notNull(),
});
