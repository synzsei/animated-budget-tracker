import { ServerFailedError, ServerUnreachableError } from './errors';

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type ServerConnection = ReturnType<typeof createServerConnection>;

const timeoutMs = 10_000;

export function createServerConnection({ serverUrl, fetch }: { serverUrl: string; fetch: Fetch }) {
  const baseUrl = serverUrl.replace(/\/+$/, '');

  /** Like `fetch`, but only the server's own answers count as one. */
  async function fetchFromServer(url: string, init?: RequestInit): Promise<Response> {
    const response = await fetch(url, init);
    // A Wi-Fi sign-in page can answer in the server's place, but not with JSON.
    if (response.ok && !response.headers.get('content-type')?.includes('application/json')) {
      throw new ServerUnreachableError('Something else answered in place of the server');
    }
    return response;
  }

  /** Gives up after a while, and tells an unreachable server apart from any other failure. */
  async function reach<Result>(attempt: (signal: AbortSignal) => Promise<Result>): Promise<Result> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      return await attempt(abort.signal);
    } catch (cause) {
      if (cause instanceof ServerFailedError) throw cause;
      throw new ServerUnreachableError('The server could not be reached', { cause });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    baseUrl,
    fetch: fetchFromServer,
    reach,

    request: (path: string, init?: RequestInit) =>
      reach(async (signal) => {
        const response = await fetchFromServer(baseUrl + path, {
          ...init,
          credentials: 'omit',
          signal,
        });
        if (!response.ok) throw new ServerFailedError(`The server answered ${response.status}`);
        return await response.json();
      }),
  };
}
