import type { Algorithm } from './types.js';

/** Times of accepted requests, oldest first. */
export type SlidingLogState = number[];

/** Exact: never more than `limit` in any window. O(limit) memory per key. */
export const slidingLog: Algorithm<SlidingLogState> = (state = [], { limit, windowMs }, now) => {
  const time = Math.max(now, state.at(-1) ?? 0);
  // A request made exactly one window ago no longer counts.
  const log = state.filter((at) => at > time - windowMs);

  const allowed = log.length < limit;
  if (allowed) log.push(time);
  // To get back under the limit, this entry has to expire.
  const blocking = log[log.length - limit] ?? time;
  return {
    state: log,
    decision: {
      allowed,
      remaining: Math.max(0, limit - log.length),
      retryAfterMs: allowed ? 0 : blocking + windowMs - time,
      resetMs: (log.at(-1) ?? time) + windowMs - time,
      delayMs: 0,
    },
  };
};
