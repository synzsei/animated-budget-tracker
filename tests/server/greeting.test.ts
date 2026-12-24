import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(() => server.stop());

test('GET /api/greeting answers with the greeting as JSON', async () => {
  const response = await server.fetch(`${server.url}/api/greeting`);

  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
  expect(await response.json()).toEqual({ message: 'Hello from the Sundown database' });
});
