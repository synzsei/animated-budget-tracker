/** The phone got no answer: no connection, or the server took too long. */
export class ServerUnreachableError extends Error {
  name = 'ServerUnreachableError';
}

/** The server answered, but with a failure rather than what was asked for. */
export class ServerFailedError extends Error {
  name = 'ServerFailedError';
}
