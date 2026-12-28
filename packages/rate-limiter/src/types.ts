export interface Rule {
  /** Requests allowed per window. For the buckets this sets the steady rate. */
  limit: number;
  windowMs: number;
  /** Bucket size: how large a burst the two bucket algorithms accept. Default: limit. */
  burst?: number;
}

export interface Decision {
  allowed: boolean;
  /** How many more requests would be accepted right now. */
  remaining: number;
  /** When rejected, the shortest wait after which a retry succeeds. Otherwise 0. */
  retryAfterMs: number;
  /** Time until the full allowance is back, if nothing else arrives. */
  resetMs: number;
  /** How long to hold an accepted request before forwarding it. Only the leaky bucket. */
  delayMs: number;
}

export interface Step<State> {
  decision: Decision;
  state: State;
}

/**
 * One request against one key. Pure: all time comes from `now` (whole milliseconds),
 * so each can be tested exactly and mirrored in a Redis script.
 * A rejected request never consumes allowance.
 */
export type Algorithm<State> = (state: State | undefined, rule: Rule, now: number) => Step<State>;
