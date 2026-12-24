import { createRoutesManifest } from '@expo/router-server/build/routes-manifest';
import { createRequestHandler } from 'expo-server/adapter/eas';
import type {
  RequestHandlerInput,
  RequestHandlerParams,
} from 'expo-server/build/vendor/abstract';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const appDirectory = path.join(__dirname, '../../src/app');

/**
 * Answers requests as Expo Hosting does, with Expo's own routing and error handling. The only
 * difference is that API routes are loaded from `src/app` instead of from an exported build, so
 * new routes need no setup.
 */
export function createHostingHandler(): (request: Request) => Promise<Response> {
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

  return async (request) => {
    try {
      return await handle(request, {}, { waitUntil: () => {} });
    } catch (error) {
      // Expo Hosting records an uncaught error as a crash and answers with a bare 500.
      console.error(error);
      return new Response('Internal server error', { status: 500 });
    }
  };
}

function withRegExp<Route extends { namedRegex: string }>(route: Route) {
  return { ...route, namedRegex: new RegExp(route.namedRegex) };
}
