export const seconds = 1000;
export const minutes = 60 * seconds;
export const days = 24 * 60 * minutes;

/** Lets a test move the date forward, while everything that waits on a real timer still works. */
export async function withClock(run: (letPass: (milliseconds: number) => void) => Promise<void>) {
  jest.useFakeTimers({
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    await run((milliseconds) => jest.setSystemTime(Date.now() + milliseconds));
  } finally {
    jest.useRealTimers();
  }
}
