import { moveClockForward } from '../support/clock';
import { startTestServer, type TestServer } from '../support/test-server';

const password = 'correct horse battery';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterEach(() => jest.useRealTimers());

afterAll(() => server.stop());

/** Calls a sign-in endpoint from a network of its own, so that tests don't use up each other's tries. */
function post(path: string, body: object, fetch = server.joinNetwork()) {
  return fetch(`${server.url}/api/auth${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function answerOf(response: Response) {
  return { status: response.status, body: await response.json() };
}

const askForCode = (email: string) =>
  post('/email-otp/send-verification-otp', { email, type: 'email-verification' });

const cookieFrom = (response: Response) => response.headers.get('set-cookie')!.split(';')[0];

async function createAccount(email: string) {
  await post('/sign-up/email', { email, password, name: '' });
  const response = await post('/confirm-email', {
    email,
    password,
    code: server.codeSentTo(email),
  });
  expect(response.status).toBe(200);
}

describe('nobody can find out whether an address has an account', () => {
  beforeAll(() => createAccount('known@example.com'));

  test('by signing in', async () => {
    const guess = 'not the password';
    const known = await answerOf(
      await post('/sign-in/email', { email: 'known@example.com', password: guess }),
    );
    const unknown = await answerOf(
      await post('/sign-in/email', { email: 'unknown@example.com', password: guess }),
    );

    expect(known.status).toBe(401);
    expect(unknown).toEqual(known);
  });

  test('by signing up', async () => {
    const shape = async (email: string) => {
      const { status, body } = await answerOf(
        await post('/sign-up/email', { email, password, name: '' }),
      );
      return { status, token: body.token, fields: Object.keys(body.user).sort() };
    };

    expect(await shape('known@example.com')).toEqual(await shape('new@example.com'));
  });

  test('by asking for a code', async () => {
    expect(await answerOf(await askForCode('unknown@example.com'))).toEqual(
      await answerOf(await askForCode('known@example.com')),
    );
    expect(server.emailsTo('unknown@example.com')).toHaveLength(0);
  });

  test('by entering codes, however often or late', async () => {
    const guess = async (email: string) =>
      answerOf(await post('/confirm-email', { email, password, code: 'wrong' }));
    const refused = await guess('unknown@example.com');
    expect(refused.status).toBe(400);

    await askForCode('known@example.com');
    for (let tries = 0; tries < 5; tries++) {
      expect(await guess('known@example.com')).toEqual(refused);
    }

    await askForCode('known@example.com');
    moveClockForward({ minutes: 11 });
    expect(await guess('known@example.com')).toEqual(refused);
  });
});

test('three wrong guesses use up a code', async () => {
  const email = 'guessed@example.com';
  await post('/sign-up/email', { email, password, name: '' });
  const code = server.codeSentTo(email);
  for (let tries = 0; tries < 3; tries++) {
    await post('/confirm-email', { email, password, code: 'wrong' });
  }

  const response = await post('/confirm-email', { email, password, code });

  expect(response.status).toBe(400);
});

test('codes for one address can be guessed at 15 times an hour, from anywhere', async () => {
  const guess = async (email: string) =>
    (await post('/confirm-email', { email, password, code: 'wrong' })).status;

  for (let tries = 0; tries < 15; tries++) expect(await guess('target@example.com')).toBe(400);
  expect(await guess('target@example.com')).toBe(429);
  expect(await guess('TARGET@example.com')).toBe(429);
  expect(await guess('someone-else@example.com')).toBe(400);
});

test('whoever confirms the address decides the password, not whoever signed up first', async () => {
  const email = 'victim@example.com';
  await post('/sign-up/email', { email, password: 'chosen by a stranger', name: '' });
  await post('/sign-up/email', { email, password, name: '' });
  await post('/confirm-email', { email, password, code: server.codeSentTo(email) });

  const stranger = await post('/sign-in/email', { email, password: 'chosen by a stranger' });
  const owner = await post('/sign-in/email', { email, password });

  expect(stranger.status).toBe(401);
  expect(owner.status).toBe(200);
});

test('a code for an address that is already confirmed does not change its password', async () => {
  const email = 'settled@example.com';
  await createAccount(email);
  await askForCode(email);
  await post('/confirm-email', {
    email,
    password: 'a different password',
    code: server.codeSentTo(email),
  });

  expect((await post('/sign-in/email', { email, password })).status).toBe(200);
});

test('a code cannot be used to confirm without a password to go with it', async () => {
  const email = 'bare@example.com';
  await post('/sign-up/email', { email, password, name: '' });

  const response = await post('/confirm-email', { email, code: server.codeSentTo(email) });

  expect(response.status).toBe(400);
});

test('an emailed code alone never signs anyone in', async () => {
  const email = 'code-only@example.com';
  await createAccount(email);

  const sent = server.emailsTo(email).length;

  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
  const signIn = await post('/sign-in/email-otp', { email, otp: server.codeSentTo(email) });

  expect(server.emailsTo(email)).toHaveLength(sent);
  expect(signIn.status).toBe(404);
});

test('guessing passwords is refused after the tenth try from one network', async () => {
  const fetch = server.joinNetwork();
  const guess = async () =>
    (await post('/sign-in/email', { email: 'known@example.com', password: 'a guess' }, fetch))
      .status;

  for (let tries = 0; tries < 10; tries++) expect(await guess()).toBe(401);
  expect(await guess()).toBe(429);

  moveClockForward({ minutes: 1, seconds: 1 });
  expect(await guess()).toBe(401);
});

test('a session ends on the server when its user signs out', async () => {
  const email = 'leaving@example.com';
  await createAccount(email);
  const signIn = await post('/sign-in/email', { email, password });
  const cookie = cookieFrom(signIn);
  const load = () => server.fetch(`${server.url}/api/greeting`, { headers: { cookie } });
  expect((await load()).status).toBe(200);

  const signOut = await server.fetch(`${server.url}/api/auth/sign-out`, {
    method: 'POST',
    headers: { cookie, 'expo-origin': 'sundown://' },
  });

  expect(signOut.status).toBe(200);
  expect((await load()).status).toBe(401);
});

test('a website cannot use the session of someone who visits it', async () => {
  const email = 'visitor@example.com';
  await createAccount(email);
  const signIn = await post('/sign-in/email', { email, password });
  const cookie = cookieFrom(signIn);

  const response = await server.fetch(`${server.url}/api/auth/sign-out`, {
    method: 'POST',
    headers: { cookie, origin: 'https://elsewhere.example' },
  });

  expect(response.status).toBe(403);
});
