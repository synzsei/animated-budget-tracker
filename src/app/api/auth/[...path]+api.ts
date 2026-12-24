import { getAuth } from '@/server/auth';

/** Sign-up, confirmation, sign-in and sign-out, all answered by Better Auth. */
export function GET(request: Request): Promise<Response> {
  return getAuth().handler(request);
}

export { GET as POST };
