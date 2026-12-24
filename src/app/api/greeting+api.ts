import { getDatabase } from '@/server/database';
import { greetings } from '@/server/schema';

export async function GET(): Promise<Response> {
  const [greeting] = await getDatabase().select({ message: greetings.message }).from(greetings);
  return Response.json(greeting);
}
