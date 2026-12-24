import { getAuth } from './auth';

/** Whose data a request may read and change. */
export type SignedInUser = { id: string; email: string };

/** Wraps an API route so that it only ever runs for a signed-in user. */
export function signedIn(answer: (request: Request, user: SignedInUser) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const session = await getAuth().api.getSession({
      headers: request.headers,
      // Extending a session has to reach the phone too, and only Better Auth's own endpoint does.
      query: { disableRefresh: true },
    });
    if (!session) return Response.json({ code: 'SIGNED_OUT' }, { status: 401 });
    return answer(request, { id: session.user.id, email: session.user.email });
  };
}
