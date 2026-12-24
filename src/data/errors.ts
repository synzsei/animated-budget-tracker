/** The phone got no answer from the server: no connection, or it took too long. */
export class ServerUnreachableError extends Error {
  name = 'ServerUnreachableError';
}

/** The server answered, but with a failure rather than what was asked for. */
export class ServerFailedError extends Error {
  name = 'ServerFailedError';
}
