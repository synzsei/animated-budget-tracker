const day = 24 * 60 * 60 * 1000;

/** Lets a test move the date forward, while everything that waits on a real timer still works. */
export async function withClock(run: (passDays: (days: number) => void) => Promise<void>) {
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
    await run((days) => jest.setSystemTime(Date.now() + days * day));
  } finally {
    jest.useRealTimers();
  }
}
