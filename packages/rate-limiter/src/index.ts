import { fixedWindow } from './fixed-window.js';
import { leakyBucket } from './leaky-bucket.js';
import { slidingCounter } from './sliding-counter.js';
import { slidingLog } from './sliding-log.js';
import { tokenBucket } from './token-bucket.js';
import type { Algorithm, Decision, Rule } from './types.js';

export type { Algorithm, Decision, Rule, Step } from './types.js';

export const algorithms = {
  fixed_window: fixedWindow,
  sliding_log: slidingLog,
  sliding_counter: slidingCounter,
  token_bucket: tokenBucket,
  leaky_bucket: leakyBucket,
};

export type AlgorithmName = keyof typeof algorithms;

export const algorithmNames = Object.keys(algorithms) as AlgorithmName[];

/** Bounds keep every calculation inside JavaScript's exact integer range. */
export function assertValidRule({ limit, windowMs, burst = limit }: Rule): void {
  const whole = (value: number, min: number, max: number) =>
    Number.isInteger(value) && value >= min && value <= max;
  if (!whole(limit, 1, 1_000_000) || !whole(burst, 1, 1_000_000)) {
    throw new RangeError('limit and burst must be whole numbers from 1 to 1000000');
  }
  if (!whole(windowMs, 100, 86_400_000)) {
    throw new RangeError('windowMs must be a whole number from 100 to 86400000');
  }
}

/**
 * State held in this process only. For tests and simulation: several gateways
 * would each count separately, which is what the Redis version (Phase 8) fixes.
 */
export function createMemoryLimiter(name: AlgorithmName, rule: Rule) {
  assertValidRule(rule);
  const algorithm = algorithms[name] as Algorithm<unknown>;
  const states = new Map<string, unknown>();
  return (key: string, now: number): Decision => {
    const { state, decision } = algorithm(states.get(key), rule, now);
    states.set(key, state);
    return decision;
  };
}
export { createRedisLimiter } from './redis.js';

/** The longest a leaky bucket may hold a request open. */
export const MAX_DELAY_MS = 30_000;

/** Why a rule cannot be used with an algorithm, or undefined if it can. */
export function ruleProblem(name: AlgorithmName, rule: Rule): string | undefined {
  try {
    assertValidRule(rule);
  } catch (error) {
    return error instanceof Error ? error.message : 'invalid rule';
  }
  const { limit, windowMs, burst = limit } = rule;
  if (name === 'leaky_bucket' && ((burst - 1) * windowMs) / limit > MAX_DELAY_MS) {
    return 'This would hold requests for more than 30 seconds. Lower the burst.';
  }
  return undefined;
}
