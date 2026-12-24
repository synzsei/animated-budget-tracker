import {
  EmailNotConfirmedError,
  InvalidEmailError,
  PasswordLengthError,
  ServerUnreachableError,
  SignedOutError,
  TooManyTriesError,
  WrongCodeError,
  WrongEmailOrPasswordError,
} from '@/data/errors';

import { moveClockForward } from '../support/clock';
import { createSignedInPhone, createTestPhone } from '../support/test-phone';
import { startTestServer, type TestServer } from '../support/test-server';

const password = 'correct horse battery';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterEach(() => {
  server.goOnline();
  jest.useRealTimers();
});

afterAll(() => server.stop());

/** A code that is certainly not the one that was sent. */
const wrongCodeFor = (email: string) =>
  server.codeSentTo(email) === '000000' ? '111111' : '000000';

test('signing up and entering the emailed code signs the user in', async () => {
  const email = 'ada@example.com';
  const data = createTestPhone(server).openApp();
  expect(await data.isSignedIn()).toBe(false);

  await data.signUp({ email, password });
  expect(await data.isSignedIn()).toBe(false);

  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });
  expect(await data.isSignedIn()).toBe(true);
  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('an account can only be used once its email is confirmed', async () => {
  const email = 'grace@example.com';
  const data = createTestPhone(server).openApp();
  await data.signUp({ email, password });

  await expect(data.signIn({ email, password })).rejects.toThrow(EmailNotConfirmedError);
  expect(await data.isSignedIn()).toBe(false);

  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });
  await createTestPhone(server).openApp().signIn({ email, password });
});

test('a wrong code is refused, and the right one still works afterwards', async () => {
  const email = 'mary@example.com';
  const data = createTestPhone(server).openApp();
  await data.signUp({ email, password });

  await expect(
    data.confirmEmail({ email, password, code: wrongCodeFor(email) }),
  ).rejects.toThrow(WrongCodeError);
  expect(await data.isSignedIn()).toBe(false);

  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });
  expect(await data.isSignedIn()).toBe(true);
});

test('a code stops working after 10 minutes, and a new one can be requested', async () => {
  const email = 'joan@example.com';
  const data = createTestPhone(server).openApp();
  await data.signUp({ email, password });
  const oldCode = server.codeSentTo(email);

  moveClockForward({ minutes: 10, seconds: 1 });

  await expect(data.confirmEmail({ email, password, code: oldCode })).rejects.toThrow(
    WrongCodeError,
  );
  await data.requestCode(email);
  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });
  expect(await data.isSignedIn()).toBe(true);
});

test('an address gets at most five codes an hour, whichever phone asks', async () => {
  const email = 'katherine@example.com';
  await createTestPhone(server).openApp().signUp({ email, password });
  for (let sent = 1; sent < 5; sent++) await createTestPhone(server).openApp().requestCode(email);

  await expect(createTestPhone(server).openApp().requestCode(email)).rejects.toThrow(
    TooManyTriesError,
  );
  expect(server.emailsTo(email)).toHaveLength(5);

  moveClockForward({ minutes: 60, seconds: 1 });
  await createTestPhone(server).openApp().requestCode(email);
  expect(server.emailsTo(email)).toHaveLength(6);
});

test('a wrong password and an unknown address are refused in the same way', async () => {
  const { email } = await createSignedInPhone(server, 'dorothy@example.com');
  const data = createTestPhone(server).openApp();

  await expect(data.signIn({ email, password: 'not the password' })).rejects.toThrow(
    WrongEmailOrPasswordError,
  );
  await expect(data.signIn({ email: 'nobody@example.com', password })).rejects.toThrow(
    WrongEmailOrPasswordError,
  );
  expect(await data.isSignedIn()).toBe(false);
});

test('an address that is not an email, or a password that is too short, is refused', async () => {
  const data = createTestPhone(server).openApp();

  await expect(data.signUp({ email: 'not-an-email', password })).rejects.toThrow(
    InvalidEmailError,
  );
  await expect(data.signUp({ email: 'short@example.com', password: '1234567' })).rejects.toThrow(
    PasswordLengthError,
  );
});

test('with no connection, signing in reports that the server is unreachable', async () => {
  const data = createTestPhone(server).openApp();
  server.goOffline();

  await expect(data.signIn({ email: 'ada@example.com', password })).rejects.toThrow(
    ServerUnreachableError,
  );
});

test('a Wi-Fi sign-in page answering in place of the server is not mistaken for success', async () => {
  const data = createTestPhone(server).openApp({
    answer: async () => new Response('<html>Sign in to Wi-Fi</html>'),
  });

  await expect(data.signUp({ email: 'cafe@example.com', password })).rejects.toThrow(
    ServerUnreachableError,
  );
});

test('the user stays signed in when the app is closed and opened again', async () => {
  const phone = await createSignedInPhone(server, 'hedy@example.com');

  const reopened = phone.openApp();
  expect(await reopened.isSignedIn()).toBe(true);
  expect(await reopened.loadGreeting()).toBe('Hello from the Sundown database');
});

test('opening the app without a connection still finds the user signed in', async () => {
  const phone = await createSignedInPhone(server, 'radia@example.com');
  server.goOffline();

  expect(await phone.openApp().isSignedIn()).toBe(true);
});

test('signing out ends the session and leaves nothing of the user on the phone', async () => {
  const phone = await createSignedInPhone(server, 'lynn@example.com');
  await phone.data.loadGreeting();

  await phone.data.signOut();

  expect(await phone.data.isSignedIn()).toBe(false);
  expect(await phone.openApp().isSignedIn()).toBe(false);
  expect(phone.everythingStored()).not.toMatch(/lynn|token/);
  await expect(phone.data.loadGreeting()).rejects.toThrow(SignedOutError);
});

test('signing out without a connection still clears the phone', async () => {
  const phone = await createSignedInPhone(server, 'annie@example.com');
  server.goOffline();

  await phone.data.signOut();

  expect(await phone.openApp().isSignedIn()).toBe(false);
  expect(phone.everythingStored()).not.toMatch(/annie|token/);
});

test('another user can sign in on the same phone after signing out', async () => {
  const phone = await createSignedInPhone(server, 'first@example.com');
  const other = await createSignedInPhone(server, 'second@example.com');
  await phone.data.signOut();

  await phone.data.signIn({ email: other.email, password: other.password });

  expect(await phone.data.isSignedIn()).toBe(true);
});

test('using the app keeps the session alive past its first 60 days', async () => {
  const phone = await createSignedInPhone(server, 'barbara@example.com');

  moveClockForward({ days: 40 });
  const app = phone.openApp();
  await Promise.all([app.loadGreeting(), app.loadGreeting()]);
  await app.renewSession();
  moveClockForward({ days: 40 });

  const data = phone.openApp();
  expect(await data.isSignedIn()).toBe(true);
  expect(await data.loadGreeting()).toBe('Hello from the Sundown database');
});

test('someone who confirms an address again gets in with its own password', async () => {
  const { email } = await createSignedInPhone(server, 'again@example.com');
  const data = createTestPhone(server).openApp();
  await data.signUp({ email, password });

  await expect(
    data.confirmEmail({ email, password: 'a new password', code: server.codeSentTo(email) }),
  ).rejects.toThrow(WrongEmailOrPasswordError);
  await data.confirmEmail({ email, password, code: server.codeSentTo(email) });

  expect(await data.isSignedIn()).toBe(true);
});

test('signing out while the session is being renewed leaves nothing behind', async () => {
  const phone = await createSignedInPhone(server, 'late@example.com');
  moveClockForward({ days: 2 });
  let answerNow = () => {};
  const data = phone.openApp({
    answer: async (url, init) => {
      const response = await phone.fetch(url, init);
      if (url.includes('get-session')) {
        await new Promise<void>((resolve, reject) => {
          answerNow = resolve;
          init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        });
      }
      return response;
    },
  });

  const renewal = data.renewSession().catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 200));
  await data.signOut();
  answerNow();
  await renewal;

  expect(await phone.openApp().isSignedIn()).toBe(false);
  expect(phone.everythingStored()).not.toMatch(/late|token/);
});

test('confirming again after the answer got lost signs the user in', async () => {
  const email = 'tunnel@example.com';
  const phone = createTestPhone(server);
  await phone.openApp().signUp({ email, password });
  const code = server.codeSentTo(email);
  const inTunnel = phone.openApp({
    answer: async (url, init) => {
      await phone.fetch(url, init);
      throw new TypeError('Network request failed');
    },
  });
  await expect(inTunnel.confirmEmail({ email, password, code })).rejects.toThrow(
    ServerUnreachableError,
  );

  const data = phone.openApp();
  await data.confirmEmail({ email, password, code });

  expect(await data.isSignedIn()).toBe(true);
});

test('a phone whose secure storage cannot be read counts as signed out', async () => {
  const data = createTestPhone(server).openApp({
    getItemAsync: () => Promise.reject(new Error('Could not decrypt the value')),
  });

  expect(await data.isSignedIn()).toBe(false);
});
