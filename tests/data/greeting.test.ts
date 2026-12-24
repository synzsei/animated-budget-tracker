import { ServerFailedError, ServerUnreachableError } from '@/data/errors';

import { createSignedInPhone } from '../support/test-phone';
import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;
let phone: Awaited<ReturnType<typeof createSignedInPhone>>;

beforeAll(async () => {
  server = await startTestServer();
  phone = await createSignedInPhone(server, 'ada@example.com');
});

afterEach(() => server.goOnline());

afterAll(() => server.stop());

test('the greeting stored in the database reaches the phone', async () => {
  const data = phone.openApp();

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('with no connection, the phone is told that the server is unreachable', async () => {
  const data = phone.openApp();
  server.goOffline();

  await expect(data.loadGreeting()).rejects.toThrow(ServerUnreachableError);
});

test('a server that never answers counts as unreachable after 10 seconds', async () => {
  jest.useFakeTimers();
  try {
    const data = phone.openApp();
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
  const data = phone.openApp();
  server.goOffline();
  await expect(data.loadGreeting()).rejects.toThrow();
  server.goOnline();

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('a server that answers with a failure is told apart from an unreachable one', async () => {
  const data = phone.openApp({ serverUrl: `${server.url}/wrong` });

  await expect(data.loadGreeting()).rejects.toThrow(ServerFailedError);
});

test('a Wi-Fi sign-in page answering in place of the server counts as unreachable', async () => {
  const data = phone.openApp({
    answer: async () => new Response('<html>Sign in to Wi-Fi</html>'),
  });

  await expect(data.loadGreeting()).rejects.toThrow(ServerUnreachableError);
});

test('a server address with a trailing slash works', async () => {
  const data = phone.openApp({ serverUrl: `${server.url}/` });

  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});
