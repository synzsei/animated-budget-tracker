/** The phone got no answer from the server: no connection, or it took too long. */
export class ServerUnreachableError extends Error {
  name = 'ServerUnreachableError';
}

/** The server answered, but with a failure rather than what was asked for. */
export class ServerFailedError extends Error {
  name = 'ServerFailedError';
}

/** The session has ended, for example because it was left unused for too long. */
export class SignedOutError extends Error {
  name = 'SignedOutError';
}

export type RefusalReason =
  | 'invalid-email'
  | 'password-too-short'
  | 'password-too-long'
  /** Or there is no account with that address. The server doesn't say which. */
  | 'wrong-password'
  /** Or it has expired, was replaced by a newer one or was tried too often. */
  | 'wrong-code'
  | 'email-not-confirmed'
  | 'too-many-requests';

/** The server understood the request and turned it down, for a reason the person can act on. */
export class RefusedError extends Error {
  name = 'RefusedError';

  constructor(readonly reason: RefusalReason) {
    super(`The server refused: ${reason}`);
  }
}
