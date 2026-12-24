import {
  InvalidEmailError,
  PasswordLengthError,
  ServerUnreachableError,
  SignedOutError,
  TooManyTriesError,
  WrongCodeError,
  WrongEmailOrPasswordError,
} from '@/data';

/** What to tell the user when something they asked for didn't work, and what to do about it. */
export function messageFor(error: Error): string {
  if (error instanceof ServerUnreachableError)
    return "Sundown can't reach its server. Check your connection and try again.";
  if (error instanceof SignedOutError) return 'Your session has ended. Sign in again to continue.';
  if (error instanceof InvalidEmailError)
    return "That doesn't look like an email address. Check it and try again.";
  if (error instanceof PasswordLengthError) return 'Use a password of 8 to 128 characters.';
  if (error instanceof WrongEmailOrPasswordError)
    return "That email and password don't match. Check both and try again.";
  if (error instanceof WrongCodeError)
    return 'That code is wrong or has expired. Check the newest email, or send a new code.';
  if (error instanceof TooManyTriesError) return 'Too many tries. Wait a minute, then try again.';
  return 'Something went wrong on the server. Try again in a moment.';
}
