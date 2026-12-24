import { getAuth } from '@/server/auth';

/** Better Auth's own endpoints. The phone reaches them through its client in the data layer. */
const handle = (request: Request) => getAuth().handler(request);

export { handle as GET, handle as POST };
