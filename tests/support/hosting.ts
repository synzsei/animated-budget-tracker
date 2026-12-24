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
 * Answers requests as the deployed server does, with Expo's own routing and error handling. API
 * routes are loaded from `src/app` instead of from an exported build, so new routes need no setup.
 * It uses the adapter that takes a web `Request`. Vercel's takes Node's requests, and finds out for
 * itself how to finish work in the background.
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
    // Work the server finishes after it has answered, such as sending an email. Waiting for it here
    // lets a test look at the outcome straight away.
    const background: Promise<unknown>[] = [];
    try {
      const response = await handle(request, {}, {
        waitUntil: (task: Promise<unknown>) => background.push(task),
      });
      await Promise.all(background);
      return response;
    } catch (error) {
      // `api/index.js` does the same on Vercel.
      console.error(error);
      return new Response('Internal server error', { status: 500 });
    }
  };
}

function withRegExp<Route extends { namedRegex: string }>(route: Route) {
  return { ...route, namedRegex: new RegExp(route.namedRegex) };
}
