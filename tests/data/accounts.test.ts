import Constants, { ExecutionEnvironment } from 'expo-constants';

import { ServerUnreachableError, SignedOutError } from '@/data/errors';

import { days, minutes, withClock } from '../support/clock';
import { createPhone, lastCodeTo, otherThan, password, signUpOn } from '../support/phone';
import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterEach(() => server.goOnline());

afterAll(() => server.stop());

const refusedBecause = (reason: string) =>
  expect.objectContaining({ name: 'RefusedError', reason });

test('a new user signs up, enters the emailed code and is signed in', async () => {
  const data = createPhone(server).openApp();
  expect(await data.loadAccount()).toBeNull();

  await data.signUp({ email: 'ana@example.com', password });
  expect(await data.loadAccount()).toBeNull();
  await data.confirmEmail({
    email: 'ana@example.com',
    password,
    code: lastCodeTo(server, 'ana@example.com'),
  });

  expect(await data.loadAccount()).toEqual({ email: 'ana@example.com' });
  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('the address is recognised with capitals and spaces around it', async () => {
  await signUpOn(createPhone(server), server, 'ben@example.com');
  const data = createPhone(server).openApp();

  await data.signIn({ email: ' Ben@Example.com ', password });

  expect(await data.loadAccount()).toEqual({ email: 'ben@example.com' });
});

test('the app works in Expo Go as well, which has a link scheme of its own', async () => {
  const { expoConfig } = Constants;
  const changes = [
    jest.replaceProperty(Constants, 'executionEnvironment', ExecutionEnvironment.StoreClient),
    jest.replaceProperty(Constants, 'expoConfig', { ...expoConfig!, hostUri: '192.168.1.2:8081' }),
  ];
  try {
    const data = await signUpOn(createPhone(server), server, 'expo-go@example.com');
    await data.signOut();
    await data.signIn({ email: 'expo-go@example.com', password });

    expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
  } finally {
    changes.forEach((change) => change.restore());
  }
});

describe('after closing and reopening the app', () => {
  test('the user is still signed in', async () => {
    const phone = createPhone(server);
    await signUpOn(phone, server, 'cat@example.com');

    const reopened = phone.openApp();

    expect(await reopened.loadAccount()).toEqual({ email: 'cat@example.com' });
    expect(await reopened.checkSession()).toEqual({ email: 'cat@example.com' });
    expect(await reopened.loadGreeting()).toBe('Hello from the Sundown database');
  });

  test('the user is still signed in without a connection', async () => {
    const phone = createPhone(server);
    await signUpOn(phone, server, 'dan@example.com');
    server.goOffline();

    const reopened = phone.openApp();

    expect(await reopened.loadAccount()).toEqual({ email: 'dan@example.com' });
    expect(await reopened.checkSession()).toEqual({ email: 'dan@example.com' });
  });

  test('someone who opens it now and then stays signed in for good', async () => {
    const phone = createPhone(server);
    await signUpOn(phone, server, 'eve@example.com');
    await withClock(async (letPass) => {
      for (let visit = 0; visit < 3; visit++) {
        letPass(60 * days);
        const reopened = phone.openApp();
        expect(await reopened.checkSession()).toEqual({ email: 'eve@example.com' });
        expect(await reopened.loadGreeting()).toBe('Hello from the Sundown database');
      }
    });
  });

  test('someone away for more than 90 days has to sign in again', async () => {
    const phone = createPhone(server);
    await signUpOn(phone, server, 'fay@example.com');
    await withClock(async (letPass) => {
      letPass(91 * days);
      const reopened = phone.openApp();
      expect(await reopened.checkSession()).toBeNull();
      expect(await reopened.loadAccount()).toBeNull();
    });
  });
});

test('signing in works after the stored session could not be read', async () => {
  await signUpOn(createPhone(server), server, 'fox@example.com');
  const phone = createPhone(server);
  let readable = false;
  const data = phone.openApp({
    secureStorage: {
      ...phone.secureStorage,
      getItemAsync: async (key) => {
        if (!readable) throw new Error('Could not decrypt the value');
        return phone.secureStorage.getItemAsync(key);
      },
    },
  });
  await expect(data.checkSession()).rejects.toThrow('Could not decrypt');
  readable = true;

  await data.signIn({ email: 'fox@example.com', password });

  expect(await data.loadAccount()).toEqual({ email: 'fox@example.com' });
});

describe('a session check that is answered late', () => {
  /** Opens the app with a connection that holds back the answer to its session check. */
  function openWithSlowCheck(phone: ReturnType<typeof createPhone>, ip: string) {
    let release = () => {};
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    const released = new Promise<void>((resolve) => (release = resolve));
    const data = phone.openApp({
      fetch: async (url, init) => {
        const response = await server.fetch(url, init, ip);
        if (url.endsWith('/get-session')) {
          answer();
          // As with any real request, giving up on it ends the wait.
          await Promise.race([
            released,
            new Promise((_, reject) =>
              init?.signal?.addEventListener('abort', () => reject(new Error('Aborted'))),
            ),
          ]);
        }
        return response;
      },
    });
    return { data, answered, release };
  }

  test('does not undo signing in again', async () => {
    const phone = createPhone(server);
    const elsewhere = createPhone(server);
    const email = 'gil@example.com';
    await signUpOn(phone, server, email);
    // The same session, ended from somewhere else.
    for (const [key, value] of phone.stored) elsewhere.stored.set(key, value);
    await elsewhere.openApp().signOut();

    const { data, answered, release } = openWithSlowCheck(phone, '192.0.2.201');
    const check = data.checkSession();
    await answered;
    await data.signOut();
    await data.signIn({ email, password });
    release();
    await check;

    expect(await data.loadAccount()).toEqual({ email });
    expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
  });

  test('does not bring anything back after signing out', async () => {
    const phone = createPhone(server);
    await signUpOn(phone, server, 'gia@example.com');
    await withClock(async (letPass) => {
      letPass(2 * days);
      const { data, answered, release } = openWithSlowCheck(phone, '192.0.2.202');
      const check = data.checkSession();
      await answered;
      await data.signOut();
      release();
      await check;
    });

    expect([...phone.stored]).toEqual([]);
  });
});

test('a request with an ended session says so, and the next check signs the phone out', async () => {
  const phone = createPhone(server);
  const data = await signUpOn(phone, server, 'gem@example.com');
  const elsewhere = createPhone(server);
  for (const [key, value] of phone.stored) elsewhere.stored.set(key, value);
  await elsewhere.openApp().signOut();

  await expect(data.loadGreeting()).rejects.toThrow(SignedOutError);
  expect(await data.checkSession()).toBeNull();
  expect([...phone.stored]).toEqual([]);
});

test('entering a code again signs in when the answer to the first time got lost', async () => {
  const phone = createPhone(server);
  const email = 'geo@example.com';
  await phone.openApp().signUp({ email, password });
  const code = lastCodeTo(server, email);
  const unlucky = phone.openApp({
    fetch: async (url, init) => {
      await server.fetch(url, init, '192.0.2.203');
      throw new TypeError('Network request failed');
    },
  });
  await expect(unlucky.confirmEmail({ email, password, code })).rejects.toThrow(
    ServerUnreachableError,
  );

  const data = phone.openApp();
  await data.confirmEmail({ email, password, code });

  expect(await data.loadAccount()).toEqual({ email });
});

describe('signing out', () => {
  test('ends the session and leaves nothing on the phone', async () => {
    const phone = createPhone(server);
    const data = await signUpOn(phone, server, 'gus@example.com');
    const storedBefore = [...phone.stored];
    expect(storedBefore.join()).toContain('session_token');

    await data.signOut();

    expect(await data.loadAccount()).toBeNull();
    expect([...phone.stored]).toEqual([]);
    // A copy of what was there, session token included, is of no use to anyone.
    const thief = createPhone(server);
    for (const [key, value] of storedBefore) thief.stored.set(key, value);
    await expect(thief.openApp().loadGreeting()).rejects.toThrow();
  });

  test('without a connection fails and keeps the user signed in, because the session goes on', async () => {
    const phone = createPhone(server);
    const data = await signUpOn(phone, server, 'hal@example.com');
    server.goOffline();

    await expect(data.signOut()).rejects.toThrow(ServerUnreachableError);

    server.goOnline();
    expect(await data.loadAccount()).toEqual({ email: 'hal@example.com' });
    expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
  });

  test('on one phone leaves another one signed in', async () => {
    const first = await signUpOn(createPhone(server), server, 'ivy@example.com');
    const second = createPhone(server).openApp();
    await second.signIn({ email: 'ivy@example.com', password });

    await first.signOut();

    expect(await second.checkSession()).toEqual({ email: 'ivy@example.com' });
  });
});

describe('the user is told why', () => {
  test('a password is wrong, in the same way as for an address without an account', async () => {
    await signUpOn(createPhone(server), server, 'jan@example.com');
    const data = createPhone(server).openApp();

    for (const email of ['jan@example.com', 'nobody@example.com']) {
      await expect(data.signIn({ email, password: 'not the password' })).rejects.toEqual(
        refusedBecause('wrong-password'),
      );
    }
    expect(await data.loadAccount()).toBeNull();
  });

  test('a code is wrong', async () => {
    const data = createPhone(server).openApp();
    const email = 'kim@example.com';
    await data.signUp({ email, password });
    const code = lastCodeTo(server, email);

    await expect(data.confirmEmail({ email, password, code: otherThan(code) })).rejects.toEqual(
      refusedBecause('wrong-code'),
    );

    expect(await data.loadAccount()).toBeNull();
    await data.confirmEmail({ email, password, code });
    expect(await data.loadAccount()).toEqual({ email });
  });

  test('a code has expired, after which a new one works', async () => {
    const data = createPhone(server).openApp();
    const email = 'lee@example.com';
    await data.signUp({ email, password });
    const expired = lastCodeTo(server, email);
    await withClock(async (letPass) => {
      letPass(11 * minutes);
      await expect(data.confirmEmail({ email, password, code: expired })).rejects.toEqual(
        refusedBecause('wrong-code'),
      );

      await data.requestNewCode(email);
      await data.confirmEmail({ email, password, code: lastCodeTo(server, email) });
    });
    expect(await data.loadAccount()).toEqual({ email });
  });

  test('an address still has to be confirmed', async () => {
    const data = createPhone(server).openApp();
    await data.signUp({ email: 'mia@example.com', password });

    await expect(data.signIn({ email: 'mia@example.com', password })).rejects.toEqual(
      refusedBecause('email-not-confirmed'),
    );
  });

  test.each([
    ['not an address', password, 'invalid-email'],
    ['ned@example.com', 'short', 'password-too-short'],
    ['ned@example.com', 'long'.repeat(50), 'password-too-long'],
  ])('signing up as %s with the password %s is refused', async (email, chosen, reason) => {
    const data = createPhone(server).openApp();

    await expect(data.signUp({ email, password: chosen })).rejects.toEqual(refusedBecause(reason));
  });

  test('there were too many requests', async () => {
    const data = createPhone(server).openApp();
    await data.signUp({ email: 'oli@example.com', password });
    for (let request = 0; request < 3; request++) await data.requestNewCode('oli@example.com');

    await expect(data.requestNewCode('oli@example.com')).rejects.toEqual(
      refusedBecause('too-many-requests'),
    );
  });

  test('the server is out of reach', async () => {
    const data = createPhone(server).openApp();
    server.goOffline();

    await expect(data.signIn({ email: 'pam@example.com', password })).rejects.toThrow(
      ServerUnreachableError,
    );
  });
});
