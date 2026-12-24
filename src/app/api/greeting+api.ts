import { requireUser } from '@/server/auth';
import { getDatabase } from '@/server/database';
import { greetings } from '@/server/schema';

export async function GET(request: Request): Promise<Response> {
  await requireUser(request);
  const [greeting] = await getDatabase().select({ message: greetings.message }).from(greetings);
  return Response.json(greeting);
}
