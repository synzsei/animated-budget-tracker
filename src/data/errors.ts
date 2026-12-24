/** The phone got no answer from the server: no connection, or it took too long. */
export class ServerUnreachableError extends Error {
  name = 'ServerUnreachableError';
}

/** The server answered, but with a failure rather than what was asked for. */
export class ServerFailedError extends Error {
  name = 'ServerFailedError';
}

/** The session has ended, on this phone or on the server. */
export class SignedOutError extends Error {
  name = 'SignedOutError';
}

export class InvalidEmailError extends Error {
  name = 'InvalidEmailError';
}

export class PasswordLengthError extends Error {
  name = 'PasswordLengthError';
}

/** Says no more than this, so that nobody can find out which addresses have an account. */
export class WrongEmailOrPasswordError extends Error {
  name = 'WrongEmailOrPasswordError';
}

/** The password was right, but the emailed code hasn't been entered yet. */
export class EmailNotConfirmedError extends Error {
  name = 'EmailNotConfirmedError';
}

/** The code is wrong, has expired, was replaced by a newer one or was guessed at too often. */
export class WrongCodeError extends Error {
  name = 'WrongCodeError';
}

export class TooManyTriesError extends Error {
  name = 'TooManyTriesError';
}
