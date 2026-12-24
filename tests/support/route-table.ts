import { readdirSync } from 'node:fs';
import path from 'node:path';

type Handler = (request: Request, params: Record<string, string>) => Response | Promise<Response>;

const appDirectory = path.join(__dirname, '../../src/app');
const apiFileSuffix = /\+api\.ts$/;

/**
 * Finds the real `+api.ts` files and answers requests with them, following Expo Router's file
 * naming: `[id]` matches one path segment and `[...rest]` matches the remaining ones. New routes
 * are picked up without any setup.
 */
export function createRouteTable(): (request: Request) => Promise<Response> {
  const routes = readdirSync(appDirectory, { recursive: true, encoding: 'utf8' })
    .filter((file) => apiFileSuffix.test(file))
    .map((file) => ({ file, ...toPattern(file.replace(apiFileSuffix, '')) }))
    .sort((a, b) => a.wildcards - b.wildcards);

  return async (request) => {
    const { pathname } = new URL(request.url);
    for (const route of routes) {
      const match = route.pattern.exec(pathname);
      if (!match) continue;

      const handlers: Record<string, Handler | undefined> = require(
        path.join(appDirectory, route.file)
      );
      const handler = handlers[request.method];
      if (!handler) return new Response('Method not allowed', { status: 405 });

      try {
        return await handler(request, { ...match.groups });
      } catch {
        // Expo Router answers an uncaught error with a bare 500.
        return new Response('Internal server error', { status: 500 });
      }
    }
    return new Response('Not found', { status: 404 });
  };
}

function toPattern(route: string) {
  const segments = route.split(path.sep);
  const source = segments
    .map((segment) =>
      segment.replace(/^\[\.\.\.(\w+)\]$/, '(?<$1>.+)').replace(/^\[(\w+)\]$/, '(?<$1>[^/]+)')
    )
    .join('/');
  return {
    pattern: new RegExp(`^/${source}$`),
    wildcards: segments.filter((segment) => segment.startsWith('[')).length,
  };
}
