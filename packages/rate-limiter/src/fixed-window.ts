import type { Algorithm } from './types.js';

export interface FixedWindowState {
  start: number;
  count: number;
}

/** Counts requests in clock-aligned windows. O(1) time and memory. */
export const fixedWindow: Algorithm<FixedWindowState> = (state, { limit, windowMs }, now) => {
  // Never step back if the clock does.
  const time = Math.max(now, state?.start ?? 0);
  const start = time - (time % windowMs);
  const used = state?.start === start ? state.count : 0;

  const allowed = used < limit;
  const count = allowed ? used + 1 : used;
  const resetMs = start + windowMs - time;
  return {
    state: { start, count },
    decision: {
      allowed,
      remaining: limit - count,
      retryAfterMs: allowed ? 0 : resetMs,
      resetMs,
      delayMs: 0,
    },
  };
};
