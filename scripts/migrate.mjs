// Applies the migrations in `drizzle/` that the database in DATABASE_URL hasn't had yet.
// `drizzle-kit migrate` does the same, but it hides connection errors and can't use a proxy.
import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { migrate } from 'drizzle-orm/neon-serverless/migrator';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Set DATABASE_URL in .env.local first');

const pool = new Pool({ connectionString });
try {
  await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
  console.log('The database is up to date.');
} finally {
  await pool.end();
}
