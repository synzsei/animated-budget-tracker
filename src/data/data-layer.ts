import { ServerFailedError, ServerUnreachableError } from './errors';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const timeoutMs = 10_000;

/** The only thing screens talk to. It hides where data comes from. */
export function createDataLayer({ serverUrl, fetch }: { serverUrl: string; fetch: Fetch }) {
  async function get(path: string) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    let response: Response;
    let body: string;
    try {
      response = await fetch(serverUrl + path, { signal: abort.signal });
      body = await response.text();
    } catch (cause) {
      throw new ServerUnreachableError('The server could not be reached', { cause });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) throw new ServerFailedError(`The server answered ${response.status}`);
    return JSON.parse(body);
  }

  return {
    async loadGreeting(): Promise<string> {
      const { message } = await get('/api/greeting');
      return message;
    },
  };
}
