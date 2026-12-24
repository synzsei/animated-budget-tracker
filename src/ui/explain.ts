import {
  minPasswordLength,
  RefusedError,
  ServerUnreachableError,
  type RefusalReason,
} from '@/data';

const refusals: Record<RefusalReason, string> = {
  'invalid-email': "That doesn't look like an email address. Check it for typos.",
  'password-too-short': `Choose a password of at least ${minPasswordLength} characters.`,
  'password-too-long': 'That password is too long. Use 128 characters or fewer.',
  'wrong-password': "That email address and password don't match. Check both and try again.",
  'wrong-code': 'That code is wrong or has expired. Check it, or ask for a new one.',
  'email-not-confirmed': 'Confirm your email address first, with the code we sent you.',
  'too-many-requests': 'That was too many tries. Wait a minute, then try again.',
};

/** Says what went wrong and what to do next. */
export function explain(error: unknown): string {
  if (error instanceof RefusedError) return refusals[error.reason];
  if (error instanceof ServerUnreachableError) {
    return "Sundown can't reach its server. Check your connection and try again.";
  }
  return 'Something went wrong on the server. Try again in a moment.';
}
