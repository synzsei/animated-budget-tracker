import { ServerFailedError, ServerUnreachableError } from './errors';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const timeoutMs = 10_000;

/** The only thing screens talk to. It hides how data is loaded. */
export function createDataLayer({ serverUrl, fetch }: { serverUrl: string; fetch: Fetch }) {
  const baseUrl = serverUrl.replace(/\/+$/, '');

  async function get(path: string) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const response = await fetch(baseUrl + path, { signal: abort.signal });
      if (!response.ok) throw new ServerFailedError(`The server answered ${response.status}`);
      // A Wi-Fi sign-in page can answer in the server's place, but not with JSON.
      return await response.json();
    } catch (cause) {
      if (cause instanceof ServerFailedError) throw cause;
      throw new ServerUnreachableError('The server could not be reached', { cause });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async loadGreeting(): Promise<string> {
      const { message } = await get('/api/greeting');
      return message;
    },
  };
}
