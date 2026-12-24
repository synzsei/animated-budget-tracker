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

    const outcome = expect(data.loadGreeting()).rejects.toThrow(ServerUnreachableError);
    await jest.advanceTimersByTimeAsync(10_000);
    await outcome;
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
