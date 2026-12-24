import { createRoutesManifest } from '@expo/router-server/build/routes-manifest';
import { createRequestHandler } from 'expo-server/adapter/eas';
import type { RequestHandlerInput, RequestHandlerParams } from 'expo-server/build/vendor/abstract';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const appDirectory = path.join(__dirname, '../../src/app');

/**
 * Answers requests as Expo Hosting does, with Expo's own routing and error handling. The only
 * difference is that API routes are loaded from `src/app` instead of from an exported build, so
 * new routes need no setup. `ip` is the address the request came from.
 */
export function createHostingHandler(): (request: Request, ip: string) => Promise<Response> {
  const files = readdirSync(appDirectory, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('+api.ts'))
    .map((file) => `./${file.split(path.sep).join('/')}`);
  const manifest = createRoutesManifest(files, {});
  if (!manifest) throw new Error(`No API routes found in ${appDirectory}`);

  const routing: RequestHandlerParams &
    Pick<RequestHandlerInput, 'getRoutesManifest' | 'getApiRoute'> = {
    getRoutesManifest: async () => ({
      ...manifest,
      apiRoutes: manifest.apiRoutes.map(withRegExp),
      htmlRoutes: [],
      notFoundRoutes: [],
      redirects: [],
      rewrites: [],
      pageHeaders: [],
    }),
    getApiRoute: async (route) => require(path.join(appDirectory, route.file)),
  };
  const handle = createRequestHandler({}, routing);

  return async (request, ip) => {
    // Work that outlives the response. It is finished here first, so tests can rely on its effects.
    const background: Promise<unknown>[] = [];
    const waitUntil = (work: Promise<unknown>) => {
      background.push(work);
    };
    try {
      const response = await handle(forwardToDeployment(request, ip), {}, { waitUntil });
      await Promise.all(background);
      return response;
    } catch (error) {
      // Expo Hosting records an uncaught error as a crash and answers with a bare 500.
      console.error(error);
      return new Response('Internal server error', { status: 500 });
    }
  };
}

/**
 * Expo Hosting passes a request on to a deployment that has an address of its own, and describes
 * the original request in headers.
 * https://docs.expo.dev/eas/hosting/reference/responses-and-headers/#request-url-and-origin
 */
function forwardToDeployment(request: Request, ip: string): Request {
  const { origin, host, pathname, search } = new URL(request.url);
  const headers = new Headers(request.headers);
  if (!headers.has('origin')) headers.set('origin', origin);
  headers.set('x-forwarded-host', host);
  headers.set('x-real-ip', ip);
  return new Request(`https://sundown--deployment.test${pathname}${search}`, {
    method: request.method,
    headers,
    body: request.body,
    duplex: 'half',
  } as RequestInit);
}

function withRegExp<Route extends { namedRegex: string }>(route: Route) {
  return { ...route, namedRegex: new RegExp(route.namedRegex) };
}
