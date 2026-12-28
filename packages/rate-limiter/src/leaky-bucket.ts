import type { Algorithm } from './types.js';

export interface LeakyBucketState {
  /** Queued work, in milliseconds multiplied by limit (whole numbers). */
  backlog: number;
  updatedAt: number;
}

/**
 * A queue that releases one request every windowMs/limit and holds at most `burst`.
 * Nothing is actually queued: the length of the backlog says when each may leave. O(1).
 */
export const leakyBucket: Algorithm<LeakyBucketState> = (state, rule, now) => {
  const { limit, windowMs, burst = limit } = rule;
  const time = Math.max(now, state?.updatedAt ?? 0);
  const waiting = state ? Math.max(0, state.backlog - (time - state.updatedAt) * limit) : 0;

  const room = (burst - 1) * windowMs;
  const allowed = waiting <= room;
  const backlog = allowed ? waiting + windowMs : waiting;
  return {
    state: { backlog, updatedAt: time },
    decision: {
      allowed,
      remaining: Math.max(0, Math.floor((burst * windowMs - backlog) / windowMs)),
      retryAfterMs: allowed ? 0 : Math.ceil((waiting - room) / limit),
      resetMs: Math.ceil(backlog / limit),
      delayMs: allowed ? Math.ceil(waiting / limit) : 0,
    },
  };
};
