import type { Algorithm } from './types.js';

export interface SlidingCounterState {
  start: number;
  current: number;
  previous: number;
}

/**
 * Estimates the sliding window from two fixed counters, assuming the previous
 * window's requests were evenly spread. O(1) memory, approximate.
 */
export const slidingCounter: Algorithm<SlidingCounterState> = (state, { limit, windowMs }, now) => {
  const time = Math.max(now, state?.start ?? 0);
  const start = time - (time % windowMs);
  const elapsed = time - start;

  let current = 0;
  let previous = 0;
  if (state?.start === start) ({ current, previous } = state);
  else if (state?.start === start - windowMs) previous = state.current;

  // Everything is multiplied by windowMs so the arithmetic stays in whole numbers.
  const weighted = previous * (windowMs - elapsed) + current * windowMs;
  const allowed = weighted + windowMs <= limit * windowMs;
  if (allowed) current += 1;

  // The elapsed time within a window at which `prev` has faded enough to admit one more.
  const admitsAt = (prev: number, used: number) =>
    windowMs - Math.floor(((limit - 1 - used) * windowMs) / prev);
  let retryAfterMs = 0;
  if (!allowed) {
    retryAfterMs =
      current < limit
        ? admitsAt(previous, current) - elapsed
        : // This window is full: wait for the next one, where it becomes "previous".
          windowMs - elapsed + admitsAt(current, 0);
  }

  const after = previous * (windowMs - elapsed) + current * windowMs;
  return {
    state: { start, current, previous },
    decision: {
      allowed,
      remaining: Math.max(0, Math.floor((limit * windowMs - after) / windowMs)),
      retryAfterMs,
      resetMs: (current > 0 ? 2 * windowMs : windowMs) - elapsed,
      delayMs: 0,
    },
  };
};
