import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(() => server.stop());

test('GET /api/greeting is refused without a session', async () => {
  const response = await server.fetch(`${server.url}/api/greeting`);

  expect(response.status).toBe(401);
  expect(await response.text()).not.toContain('Hello');
});

test('GET /api/greeting is refused with a made-up session', async () => {
  const response = await server.fetch(`${server.url}/api/greeting`, {
    headers: { cookie: '__Secure-better-auth.session_token=made-up.made-up' },
  });

  expect(response.status).toBe(401);
});
