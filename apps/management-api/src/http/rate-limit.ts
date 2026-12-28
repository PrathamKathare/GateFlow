import { AppError } from '@gateflow/shared';
import type { Request, RequestHandler, Response } from 'express';
import type { Redis } from 'ioredis';

// Count and set the expiry in one atomic step. As two commands, a crash between
// them would leave a counter that never expires.
const HIT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return { count, redis.call('PTTL', KEYS[1]) }
`;

interface Options {
  redis: Redis;
  prefix: string;
  limit: number;
  windowMs: number;
  key: (req: Request, res: Response) => string;
  /** Allow requests when Redis is unreachable. Off unless stated. */
  failOpen?: boolean;
}

/** A small fixed-window limiter for the management API's own sensitive routes. */
export function rateLimit(options: Options): RequestHandler {
  const { redis, prefix, limit, windowMs, key, failOpen = false } = options;
  return async (req, res, next) => {
    let reply: [number, number];
    try {
      reply = (await redis.eval(HIT, 1, `${prefix}:${key(req, res)}`, windowMs)) as [
        number,
        number,
      ];
    } catch (error) {
      req.log.error({ err: error, failOpen }, 'rate limiter unavailable');
      if (failOpen) {
        next();
        return;
      }
      // Closed by default: without a counter, password guessing would be unlimited.
      throw new AppError(503, 'LIMITER_UNAVAILABLE', 'Please try again shortly.');
    }
    const [count, ttlMs] = reply;
    if (count > limit) {
      res.setHeader('retry-after', Math.max(1, Math.ceil(ttlMs / 1000)));
      throw new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please wait and try again.');
    }
    next();
  };
}
