import type { Algorithm } from './types.js';

export interface TokenBucketState {
  /** Tokens multiplied by windowMs, so refills are exact whole numbers. */
  units: number;
  updatedAt: number;
}

/**
 * Tokens drip in at limit/windowMs up to `burst`; each request spends one.
 * Allows bursts while holding the long-run average. O(1).
 */
export const tokenBucket: Algorithm<TokenBucketState> = (state, rule, now) => {
  const { limit, windowMs, burst = limit } = rule;
  const capacity = burst * windowMs;
  const time = Math.max(now, state?.updatedAt ?? 0);

  // Refill lazily for the time that passed: no background timer is needed.
  const refilled = state
    ? Math.min(capacity, state.units + (time - state.updatedAt) * limit)
    : capacity;

  const allowed = refilled >= windowMs;
  const units = allowed ? refilled - windowMs : refilled;
  return {
    state: { units, updatedAt: time },
    decision: {
      allowed,
      remaining: Math.floor(units / windowMs),
      retryAfterMs: allowed ? 0 : Math.ceil((windowMs - units) / limit),
      resetMs: Math.ceil((capacity - units) / limit),
      delayMs: 0,
    },
  };
};
