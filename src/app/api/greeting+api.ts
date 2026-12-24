import { getDatabase } from '@/server/database';
import { greetings } from '@/server/schema';
import { signedIn } from '@/server/signed-in';

export const GET = signedIn(async () => {
  const [greeting] = await getDatabase().select({ message: greetings.message }).from(greetings);
  return Response.json(greeting);
});
