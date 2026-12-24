import { lt, sql } from 'drizzle-orm';

import { getDatabase } from './database';
import { addressLimits } from './schema';

/**
 * Counts a try for an email address and says whether it is within `max` an hour. Better Auth's own
 * limits count by network, so on their own they would let many networks flood one inbox, or guess
 * the code for one address. Addresses without an account are counted too, so they look the same.
 */
export async function allowForAddress(
  action: 'send-code' | 'guess-code',
  email: string,
  max: number,
): Promise<boolean> {
  const database = getDatabase();
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  await database.delete(addressLimits).where(lt(addressLimits.since, hourAgo));
  const [{ count }] = await database
    .insert(addressLimits)
    .values({ key: `${action}|${email.toLowerCase()}`, count: 1, since: now })
    .onConflictDoUpdate({
      target: addressLimits.key,
      set: { count: sql`${addressLimits.count} + 1` },
    })
    .returning({ count: addressLimits.count });
  return count <= max;
}
