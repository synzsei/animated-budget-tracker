import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth/minimal';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { runTask, StatusError } from 'expo-server';

import { confirmEmail, passwordLength } from './confirm-email';
import { getDatabase } from './database';
import { getEmailSender } from './email';
import { accounts, rateLimits, sessions, users, verifications } from './schema';

const day = 24 * 60 * 60;

let auth: ReturnType<typeof createAuth> | undefined;

/** Creates it on first use, so importing this module never needs a secret or a database. */
export function getAuth() {
  auth ??= createAuth();
  return auth;
}

/** The user who sent this request. Without a valid session the request ends here with a 401. */
export async function requireUser(request: Request) {
  const session = await getAuth().api.getSession({ request, headers: request.headers, asResponse: false });
  if (!session) throw new StatusError(401, 'Sign in first');
  return session.user;
}

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET is not set');

  const codes = emailOTP({
    otpLength: 6,
    expiresIn: 10 * 60,
    storeOTP: 'hashed',
    sendVerificationOnSignUp: true,
    disableSignUp: true,
    async sendVerificationOTP({ email, otp, type }) {
      // The other types belong to ways of signing in that are switched off below.
      if (type !== 'email-verification') return;
      await getEmailSender().send({
        to: email,
        subject: `${otp} is your Sundown code`,
        text: `Your Sundown confirmation code is ${otp}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
      });
    },
  });

  return betterAuth({
    appName: 'Sundown',
    secret,
    baseURL: { allowedHosts: allowedHosts(), protocol: 'auto' },
    trustedOrigins: ['sundown://'],
    database: drizzleAdapter(getDatabase(), {
      provider: 'pg',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
        rateLimit: rateLimits,
      },
    }),
    session: { expiresIn: 60 * day, updateAge: day },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: passwordLength.min,
      maxPasswordLength: passwordLength.max,
    },
    // Ways to use an emailed code that Sundown doesn't offer. Confirming goes through `confirmEmail`.
    disabledPaths: [
      '/email-otp/verify-email',
      '/sign-in/email-otp',
      '/email-otp/check-verification-otp',
      '/email-otp/request-email-change',
      '/email-otp/change-email',
      '/email-otp/request-password-reset',
      '/email-otp/reset-password',
      '/forget-password/email-otp',
    ],
    // In the database, because a server on Vercel can be many copies that share no memory.
    // Each limit counts one network's calls to one endpoint.
    rateLimit: {
      enabled: true,
      storage: 'database',
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/email-otp/send-verification-otp': { window: 60, max: 3 },
        '/confirm-email': { window: 60, max: 10 },
      },
    },
    advanced: {
      // Emails go out after the answer, so that its timing doesn't show whether one was sent.
      backgroundTasks: { handler: (task) => runTask(() => task) },
      // Spelled out because Better Auth would otherwise drop this protection while testing.
      disableOriginCheck: false,
    },
    plugins: [
      expo(),
      codes,
      confirmEmail(codes),
    ],
  });
}

/** The addresses this server answers at. Only a development server accepts any. */
function allowedHosts() {
  if (process.env.NODE_ENV === 'development') return ['*'];
  return [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ].filter((host) => host !== undefined);
}
