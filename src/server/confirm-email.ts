import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, isAPIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type { emailOTP } from 'better-auth/plugins/email-otp';
import * as z from 'zod';

export const passwordLength = { min: 8, max: 128 };

/**
 * Adds `POST /confirm-email`, which takes the emailed code and signs the user in. It replaces Better
 * Auth's own endpoint for two reasons:
 *
 * - Anyone can sign up with someone else's address, but only its owner gets the code. So the
 *   password that counts is the one sent along with the code, not the one from signing up.
 * - Better Auth tells wrong, expired and overused codes apart. Only an address with an account has
 *   a code that can expire, so its answer would give the account away. This one never says which.
 */
export function confirmEmail(codes: ReturnType<typeof emailOTP>) {
  return {
    id: 'confirm-email',
    endpoints: {
      confirmEmail: createAuthEndpoint(
        '/confirm-email',
        {
          method: 'POST',
          body: z.object({
            email: z.email(),
            password: z.string().min(passwordLength.min).max(passwordLength.max),
            code: z.string(),
          }),
        },
        async (ctx) => {
          const { password, code: otp } = ctx.body;
          const email = ctx.body.email.toLowerCase();
          const { internalAdapter } = ctx.context;

          try {
            const type = 'email-verification' as const;
            await codes.endpoints.checkVerificationOTP({ ...ctx, body: { email, otp, type } });
          } catch (error) {
            if (isAPIError(error)) throw new APIError('BAD_REQUEST', { code: 'INVALID_CODE' });
            throw error;
          }

          const found = await internalAdapter.findUserByEmail(email, { includeAccounts: true });
          if (!found) throw new APIError('BAD_REQUEST', { code: 'INVALID_CODE' });
          const { user, accounts } = found;
          if (user.emailVerified) return ctx.json({ signedIn: false });

          const hash = await ctx.context.password.hash(password);
          if (accounts.some((account) => account.providerId === 'credential')) {
            await internalAdapter.updatePassword(user.id, hash);
          } else {
            // Signing up was cut off between saving the user and saving the password.
            await internalAdapter.linkAccount({
              userId: user.id,
              providerId: 'credential',
              accountId: user.id,
              password: hash,
            });
          }

          await codes.endpoints.verifyEmailOTP({ ...ctx, body: { email, otp } });
          const session = await internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user: { ...user, emailVerified: true } });
          return ctx.json({ signedIn: true });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
