import { days, seconds, withClock } from '../support/clock';
import { lastCodeTo as lastCode, otherThan, password } from '../support/phone';
import { startTestServer, type TestServer } from '../support/test-server';

let server: TestServer;

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(() => server.stop());

let lastIp = 0;

/** Someone calling the server directly from an address of their own, so rate limits don't mix. */
function newCaller() {
  const ip = `198.51.100.${++lastIp}`;
  const post = (path: string, body: object, headers?: Record<string, string>) =>
    server.fetch(
      `${server.url}/api/auth${path}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
      },
      ip,
    );
  return {
    post,
    signUp: (email: string, chosen = password) =>
      post('/sign-up/email', { name: '', email, password: chosen }),
    signIn: (email: string, chosen = password) =>
      post('/sign-in/email', { email, password: chosen }),
    confirm: (email: string, otp: string, chosen = password) =>
      post('/email-otp/verify-email', { email, otp, password: chosen }),
    requestCode: (email: string) =>
      post('/email-otp/send-verification-otp', { email, type: 'email-verification' }),
  };
}

const lastCodeTo = (address: string) => lastCode(server, address);
const emailsTo = (address: string) => server.emails.filter(({ to }) => to === address);

async function signUpAndConfirm(email: string) {
  const caller = newCaller();
  await caller.signUp(email);
  const response = await caller.confirm(email, lastCodeTo(email));
  expect(response.status).toBe(200);
  return response;
}

test('signing up emails a 6-digit code to the new address', async () => {
  const response = await newCaller().signUp('ana@example.com');

  expect(response.status).toBe(200);
  expect(emailsTo('ana@example.com')).toEqual([
    {
      to: 'ana@example.com',
      subject: expect.stringMatching(/\b\d{6}\b/),
      text: expect.stringMatching(/\b\d{6}\b/),
    },
  ]);
});

test('an account gives no session until its code is entered', async () => {
  const caller = newCaller();
  const signedUp = await caller.signUp('ben@example.com');
  expect(signedUp.headers.get('set-cookie')).toBeNull();

  const tooEarly = await caller.signIn('ben@example.com');
  expect(tooEarly.status).toBe(403);
  expect(tooEarly.headers.get('set-cookie')).toBeNull();

  const confirmed = await caller.confirm('ben@example.com', lastCodeTo('ben@example.com'));
  expect(confirmed.status).toBe(200);
  expect(confirmed.headers.get('set-cookie')).toContain('session_token');
});

test('a code does not confirm an account for someone who does not know its password', async () => {
  const caller = newCaller();
  await caller.signUp('cat@example.com');
  const code = lastCodeTo('cat@example.com');

  const wrongPassword = await caller.confirm('cat@example.com', code, 'not the password');
  const wrongCode = await caller.confirm('cat@example.com', otherThan(code));

  expect(wrongPassword.status).toBe(400);
  expect(await wrongPassword.json()).toEqual(await wrongCode.json());
  expect((await caller.signIn('cat@example.com')).status).toBe(403);
});

test('whoever signed up first with an address they do not own is locked out by its owner', async () => {
  await newCaller().signUp('dan@example.com', 'chosen by a stranger');

  const owner = newCaller();
  await owner.signUp('dan@example.com', 'chosen by the owner');
  await owner.confirm('dan@example.com', lastCodeTo('dan@example.com'), 'chosen by the owner');

  expect((await owner.signIn('dan@example.com', 'chosen by the owner')).status).toBe(200);
  expect((await newCaller().signIn('dan@example.com', 'chosen by a stranger')).status).toBe(401);
});

test('a refused sign-up leaves an account that is waiting for its code alone', async () => {
  const email = 'dee@example.com';
  await newCaller().signUp(email);
  const code = lastCodeTo(email);

  expect((await newCaller().signUp(email, 'x')).status).toBe(400);

  expect((await newCaller().confirm(email, code)).status).toBe(200);
});

test('a website cannot use the session of someone who visits it', async () => {
  const cookie = (await signUpAndConfirm('deb@example.com')).headers.get('set-cookie') ?? '';

  const fromWebsite = await newCaller().post(
    '/sign-out',
    {},
    { cookie: cookie.split(';')[0], origin: 'https://elsewhere.example' },
  );

  expect(fromWebsite.status).toBe(403);
});

test('signing up does not reveal that an address already has an account', async () => {
  await signUpAndConfirm('eve@example.com');
  const emailsBefore = emailsTo('eve@example.com').length;

  const taken = await newCaller().signUp('eve@example.com', 'another password');
  const free = await newCaller().signUp('fay@example.com', 'another password');

  expect(taken.status).toBe(free.status);
  const anonymous = ({ user, ...rest }: { user: Record<string, unknown> }) => ({
    ...rest,
    fields: Object.keys(user).sort(),
    confirmed: user.emailVerified,
  });
  expect(anonymous(await taken.json())).toEqual(anonymous(await free.json()));
  expect(emailsTo('eve@example.com')).toHaveLength(emailsBefore);
  expect((await newCaller().signIn('eve@example.com')).status).toBe(200);
});

test('asking for a code answers the same whether or not the address has an account', async () => {
  await newCaller().signUp('gus@example.com');
  await signUpAndConfirm('hal@example.com');
  const emailsBefore = server.emails.length;

  const answers = await Promise.all(
    ['gus@example.com', 'hal@example.com', 'nobody@example.com'].map(async (email) => {
      const response = await newCaller().requestCode(email);
      return { status: response.status, body: await response.json() };
    }),
  );

  expect(answers[1]).toEqual(answers[0]);
  expect(answers[2]).toEqual(answers[0]);
  // Only the unconfirmed account needs one.
  expect(server.emails.slice(emailsBefore).map(({ to }) => to)).toEqual(['gus@example.com']);
});

test('a wrong password answers the same whether or not the address has an account', async () => {
  await signUpAndConfirm('ivy@example.com');

  const known = await newCaller().signIn('ivy@example.com', 'not the password');
  const unknown = await newCaller().signIn('nobody@example.com', 'not the password');

  expect(known.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(await known.json()).toEqual(await unknown.json());
});

test('a new code replaces the one before it', async () => {
  const caller = newCaller();
  await caller.signUp('jan@example.com');
  const first = lastCodeTo('jan@example.com');
  await caller.requestCode('jan@example.com');
  const second = lastCodeTo('jan@example.com');

  // Once in a million times both codes are the same, and there is nothing to tell apart.
  if (first !== second) {
    expect((await caller.confirm('jan@example.com', first)).status).toBe(400);
  }
  expect((await caller.confirm('jan@example.com', second)).status).toBe(200);
});

test('a code stops working after 3 wrong tries', async () => {
  const email = 'kim@example.com';
  await newCaller().signUp(email);
  const code = lastCodeTo(email);
  for (let attempt = 0; attempt < 3; attempt++) {
    // Each from another address, so that the limit on requests isn't what stops them.
    expect((await newCaller().confirm(email, otherThan(code))).status).toBe(400);
  }

  expect((await newCaller().confirm(email, code)).status).not.toBe(200);
});

test('one caller can request 3 codes a minute', async () => {
  const caller = newCaller();
  await newCaller().signUp('lee@example.com');
  for (let request = 0; request < 3; request++) {
    expect((await caller.requestCode('lee@example.com')).status).toBe(200);
  }

  expect((await caller.requestCode('lee@example.com')).status).toBe(429);
  expect((await newCaller().requestCode('lee@example.com')).status).toBe(200);
});

test('signing up, which also sends a code, is limited to 3 times a minute', async () => {
  const caller = newCaller();
  await withClock(async (letPass) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await caller.signUp(`mia${attempt}@example.com`)).status).toBe(200);
      letPass(12 * seconds);
    }
    expect((await caller.signUp('mia3@example.com')).status).toBe(429);
    letPass(60 * seconds);
    expect((await caller.signUp('mia3@example.com')).status).toBe(200);
  });
});

test.each([
  ['/sign-in/email-otp', { email: 'ned@example.com', otp: '123456' }],
  [
    '/email-otp/check-verification-otp',
    { email: 'ned@example.com', otp: '123456', type: 'sign-in' },
  ],
  ['/email-otp/request-password-reset', { email: 'ned@example.com' }],
  ['/forget-password/email-otp', { email: 'ned@example.com' }],
  ['/email-otp/reset-password', { email: 'ned@example.com', otp: '123456', password }],
  ['/email-otp/request-email-change', { newEmail: 'ned@example.com' }],
  ['/email-otp/change-email', { newEmail: 'ned@example.com', otp: '123456' }],
])('%s is closed, because the app has no use for it', async (path, body) => {
  expect((await newCaller().post(path, body)).status).toBe(404);
});

describe('a request for data', () => {
  const requestData = (cookie?: string) =>
    server.fetch(`${server.url}/api/greeting`, { headers: cookie ? { cookie } : {} });
  const cookieFrom = (response: Response) =>
    response.headers.get('set-cookie')?.split(';')[0] ?? '';

  test('is answered with a valid session', async () => {
    const cookie = cookieFrom(await signUpAndConfirm('oli@example.com'));

    const response = await requestData(cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: 'Hello from the Sundown database' });
  });

  test('is refused without a session', async () => {
    const response = await requestData();

    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain('Hello');
  });

  test('is refused with a made-up session', async () => {
    const cookie = cookieFrom(await signUpAndConfirm('pam@example.com'));
    const [name] = cookie.split('=');

    expect((await requestData(`${name}=made-up.signature`)).status).toBe(401);
  });

  test('is refused once the session was signed out', async () => {
    const cookie = cookieFrom(await signUpAndConfirm('quin@example.com'));
    const fromApp = { cookie, 'expo-origin': 'sundown://' };
    const signedOut = await newCaller().post('/sign-out', {}, fromApp);
    expect(signedOut.status).toBe(200);

    expect((await requestData(cookie)).status).toBe(401);
  });

  test('is refused once the session has expired', async () => {
    const cookie = cookieFrom(await signUpAndConfirm('ray@example.com'));
    await withClock(async (letPass) => {
      letPass(89 * days);
      expect((await requestData(cookie)).status).toBe(200);
      letPass(2 * days);
      expect((await requestData(cookie)).status).toBe(401);
    });
  });
});
