import { setTimeout as sleep } from 'node:timers/promises';
import type { AlgorithmName, Decision, Rule } from '@gateflow/rate-limiter';
import { AppError } from '@gateflow/shared';
import type { Request, Response } from 'express';

export interface Policy {
  algorithm: AlgorithmName;
  rule: Rule;
}

export type Limiter = (name: AlgorithmName, key: string, rule: Rule) => Promise<Decision>;

const seconds = (ms: number) => Math.ceil(ms / 1000);

/**
 * Counts this request and either lets it continue or throws 429. Returns false
 * if the client left while the request was waiting its turn.
 */
export async function enforceLimit(
  limiter: Limiter,
  { algorithm, rule }: Policy,
  counter: string,
  failOpen: boolean,
  req: Request,
  res: Response,
): Promise<boolean> {
  let decision: Decision;
  try {
    // Never retried: a call that timed out may still have been counted.
    decision = await limiter(algorithm, counter, rule);
  } catch (error) {
    req.log.error({ err: error, failOpen }, 'rate limiter unavailable');
    if (failOpen) return true;
    throw new AppError(503, 'LIMITER_UNAVAILABLE', 'Please try again shortly.');
  }

  res.setHeader('ratelimit-limit', rule.limit);
  res.setHeader('ratelimit-remaining', decision.remaining);
  res.setHeader('ratelimit-reset', seconds(decision.resetMs));
  if (!decision.allowed) {
    res.locals['rateLimited'] = true;
    res.setHeader('retry-after', Math.max(1, seconds(decision.retryAfterMs)));
    throw new AppError(429, 'RATE_LIMITED', 'Too many requests. Please slow down.');
  }

  if (decision.delayMs > 0) await sleep(decision.delayMs);
  return !res.destroyed;
}
