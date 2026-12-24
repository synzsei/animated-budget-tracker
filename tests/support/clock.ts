/** Moves the date for phone and server alike. Timers keep running. Undo with `useRealTimers`. */
export function moveClockForward({ days = 0, minutes = 0, seconds = 0 }) {
  jest.useFakeTimers({
    now: Date.now() + ((days * 24 * 60 + minutes) * 60 + seconds) * 1000,
    doNotFake: [
      'nextTick',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'hrtime',
      'performance',
    ],
  });
}
