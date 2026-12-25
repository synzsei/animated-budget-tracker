import { createRoutesManifest } from '@expo/router-server/build/routes-manifest';
import { createRequestHandler } from 'expo-server/adapter/vercel';
import type { RequestHandlerInput, RequestHandlerParams } from 'expo-server/build/vendor/abstract';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readdirSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

const appDirectory = path.join(__dirname, '../../src/app');

type RequestContext = { waitUntil: (work: Promise<unknown>) => void };

// Where Vercel keeps what belongs to the request being answered.
const requestContext = new AsyncLocalStorage<RequestContext>();
Object.assign(globalThis, {
  [Symbol.for('@vercel/request-context')]: { get: () => requestContext.getStore() },
});

/**
 * Answers requests as Vercel does with `api/index.js`, with Expo's own routing and error handling.
 * The only difference is that API routes are loaded from `src/app` instead of from an exported
 * build, so new routes need no setup. `ip` is the address the request came from.
 */
export async function startVercel() {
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
  const handle = createRequestHandler({ build: appDirectory }, routing);

  const vercel = http.createServer(async (request, response) => {
    // Work that outlives the response. It is finished here first, so tests can rely on its effects.
    const background: Promise<unknown>[] = [];
    const end = response.end.bind(response);
    response.end = ((...rest: Parameters<typeof end>) => {
      void Promise.allSettled(background).then(() => end(...rest));
      return response;
    }) as typeof response.end;

    const context = { waitUntil: (work: Promise<unknown>) => void background.push(work) };
    try {
      await requestContext.run({ ...context }, () => handle(request, response));
    } catch (error) {
      // Vercel records an uncaught error as a crash and answers with a page of its own.
      console.error(error);
      response.writeHead(500).end('A server error has occurred');
    }
  });
  await new Promise<void>((resolve) => vercel.listen(0, '127.0.0.1', resolve));
  const { port } = vercel.address() as AddressInfo;

  return {
    fetch: (request: Request, ip: string) => send(forward(request, ip), port),
    stop: async () => {
      vercel.closeAllConnections();
      await new Promise((resolve) => vercel.close(resolve));
    },
  };
}

/**
 * Vercel describes the original request in headers, and replaces any the caller made up.
 * https://vercel.com/docs/headers/request-headers
 */
function forward(request: Request, ip: string): Request {
  const { host } = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.set('host', host);
  headers.set('x-forwarded-host', host);
  headers.set('x-forwarded-proto', 'https');
  headers.set('x-forwarded-for', ip);
  headers.set('x-real-ip', ip);
  return new Request(request, { headers });
}

async function send(request: Request, port: number): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const body = Buffer.from(await request.arrayBuffer());
  return new Promise((resolve, reject) => {
    http
      .request(
        {
          host: '127.0.0.1',
          port,
          path: pathname + search,
          method: request.method,
          headers: Object.fromEntries(request.headers),
        },
        (answer) => {
          const chunks: Buffer[] = [];
          answer.on('data', (chunk) => chunks.push(chunk));
          answer.on('error', reject);
          answer.on('end', () => {
            const headers = new Headers();
            for (const [name, values] of Object.entries(answer.headersDistinct)) {
              for (const value of values ?? []) headers.append(name, value);
            }
            const content = chunks.length ? Buffer.concat(chunks) : null;
            resolve(new Response(content, { status: answer.statusCode, headers }));
          });
        },
      )
      .on('error', reject)
      .end(body);
  });
}

function withRegExp<Route extends { namedRegex: string }>(route: Route) {
  return { ...route, namedRegex: new RegExp(route.namedRegex) };
}
