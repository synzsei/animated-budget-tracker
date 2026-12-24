import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { runTask } from 'expo-server';

import { codeLength, maxPasswordLength, minPasswordLength } from '@/account-rules';

import { getDatabase } from './database';
import { getEmailSender } from './email';
import { rateLimits, sessions, signInMethods, users, verifications } from './schema';

const day = 24 * 60 * 60;
const codeLifetimeMinutes = 10;

let auth: ReturnType<typeof createAuth> | undefined;

/** Set up on first use, so importing this module never needs a database or a secret. */
export function getAuth() {
  auth ??= createAuth();
  return auth;
}

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET is not set');

  return betterAuth({
    // The deployed server's requests carry the address of one deployment, not the public one, so
    // the public one has to be configured. A development server can go by the request.
    baseURL: process.env.BETTER_AUTH_URL,
    secret,
    trustedOrigins: ['sundown://'],
    database: drizzleAdapter(getDatabase(), {
      provider: 'pg',
      schema: {
        user: users,
        session: sessions,
        account: signInMethods,
        verification: verifications,
        rateLimit: rateLimits,
      },
    }),
    // Opening the app at least this often keeps someone signed in.
    session: { expiresIn: 90 * day, updateAge: day },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength,
      maxPasswordLength,
    },
    emailVerification: { autoSignInAfterVerification: true },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/sign-up/email') await forgetUnconfirmedAccount(ctx);
        if (ctx.path === '/email-otp/verify-email') await requirePassword(ctx);
      }),
    },
    rateLimit: {
      enabled: true,
      // Every request can reach a different server, so counting in memory would miss most of them.
      storage: 'database',
      // Better Auth has limits of its own for signing in, and for sending and entering codes.
      customRules: { '/sign-up/email': { window: 60, max: 3 } },
    },
    // The plugin that emails codes can also use them for these, which would be ways into an
    // account without its password.
    disabledPaths: [
      '/sign-in/email-otp',
      '/email-otp/check-verification-otp',
      '/email-otp/request-password-reset',
      '/forget-password/email-otp',
      '/email-otp/reset-password',
      '/email-otp/request-email-change',
      '/email-otp/change-email',
    ],
    advanced: {
      // The default, except that Better Auth would skip the check in tests.
      disableOriginCheck: false,
      // Set by Expo Hosting, so a caller can't choose it.
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
      // Emails are sent after the response, so its timing doesn't tell whether one was sent.
      backgroundTasks: { handler: (task) => runTask(() => task) },
    },
    plugins: [
      expo(),
      emailOTP({
        otpLength: codeLength,
        expiresIn: codeLifetimeMinutes * 60,
        storeOTP: 'encrypted',
        sendVerificationOnSignUp: true,
        async sendVerificationOTP({ email, otp }, ctx) {
          const found = await ctx?.context.internalAdapter.findUserByEmail(email);
          if (!found || found.user.emailVerified) return;
          await getEmailSender().send({
            to: email,
            subject: `${otp} is your Sundown code`,
            text: `Enter ${otp} in Sundown to confirm your email address. The code works for ${codeLifetimeMinutes} minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
          });
        },
      }),
    ],
  });
}

type HookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/**
 * Signing up again replaces an account that was never confirmed. Otherwise the first person to
 * type an address, who may not own it, would have chosen its password.
 */
async function forgetUnconfirmedAccount(ctx: HookContext) {
  // Better Auth is about to refuse any other password, and then nothing may have changed.
  const length = typeof ctx.body?.password === 'string' ? ctx.body.password.length : 0;
  if (length < minPasswordLength || length > maxPasswordLength) return;

  const found = await findUserWithSignInMethods(ctx);
  if (found && !found.user.emailVerified) {
    await ctx.context.internalAdapter.deleteUser(found.user.id);
  }
}

/**
 * Confirming needs the password as well as the code, so that nobody can be led into confirming an
 * account that somebody else set up with their address. A wrong password looks like a wrong code.
 */
async function requirePassword(ctx: HookContext) {
  const password = typeof ctx.body?.password === 'string' ? ctx.body.password : '';
  const found = await findUserWithSignInMethods(ctx);
  const hash = found?.accounts.find(({ providerId }) => providerId === 'credential')?.password;
  // Hashing takes a while, so an address without an account must cost the same time.
  const matches = hash
    ? await ctx.context.password.verify({ hash, password })
    : await ctx.context.password.hash(password).then(() => false);
  if (!matches) throw new APIError('BAD_REQUEST', { code: 'INVALID_OTP', message: 'Invalid OTP' });
}

async function findUserWithSignInMethods(ctx: HookContext) {
  const email = ctx.body?.email;
  if (typeof email !== 'string') return null;
  return ctx.context.internalAdapter.findUserByEmail(email.toLowerCase(), {
    includeAccounts: true,
  });
}
