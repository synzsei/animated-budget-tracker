import { createDataLayer } from '@/data/data-layer';
import { ServerFailedError, ServerUnreachableError } from '@/data/errors';

import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterEach(() => server.goOnline());

afterAll(() => server.stop());

test('the greeting stored in the database reaches the phone', async () => {
  const data = createDataLayer({ serverUrl: server.url, fetch: server.fetch });

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('with no connection, the phone is told that the server is unreachable', async () => {
  const data = createDataLayer({ serverUrl: server.url, fetch: server.fetch });
  server.goOffline();

  await expect(data.loadGreeting()).rejects.toThrow(ServerUnreachableError);
});

test('a server that never answers counts as unreachable after 10 seconds', async () => {
  jest.useFakeTimers();
  try {
    const data = createDataLayer({ serverUrl: server.url, fetch: server.fetch });
    server.stopAnswering();

    const settled = jest.fn();
    const outcome = data.loadGreeting().catch((error) => error);
    outcome.then(settled);

    await jest.advanceTimersByTimeAsync(9_999);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(await outcome).toBeInstanceOf(ServerUnreachableError);
  } finally {
    jest.useRealTimers();
  }
});

test('the greeting loads again once the connection returns', async () => {
  const data = createDataLayer({ serverUrl: server.url, fetch: server.fetch });
  server.goOffline();
  await expect(data.loadGreeting()).rejects.toThrow();
  server.goOnline();

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('a server that answers with a failure is told apart from an unreachable one', async () => {
  const data = createDataLayer({ serverUrl: `${server.url}/wrong`, fetch: server.fetch });

  await expect(data.loadGreeting()).rejects.toThrow(ServerFailedError);
});

test('a Wi-Fi sign-in page answering in place of the server counts as unreachable', async () => {
  const data = createDataLayer({
    serverUrl: server.url,
    fetch: async () => new Response('<html>Sign in to Wi-Fi</html>'),
  });

  await expect(data.loadGreeting()).rejects.toThrow(ServerUnreachableError);
});

test('a server address with a trailing slash works', async () => {
  const data = createDataLayer({ serverUrl: `${server.url}/`, fetch: server.fetch });

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});
