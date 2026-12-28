import type { Redis } from 'ioredis';

/**
 * Slows down callers who keep sending bad keys or unknown API names, each of
 * which costs a database lookup. The count is shared in Redis; the block is
 * remembered locally, so well-behaved requests pay no extra round trip.
 */
export function createFailureGuard(
  redis: Pick<Redis, 'multi'>,
  { limit = 30, windowMs = 60_000, now = Date.now, maxTracked = 10_000 } = {},
) {
  const blocked = new Map<string, number>();
  return {
    /** Seconds the caller must wait, or 0. */
    retryAfter(address: string): number {
      const until = blocked.get(address);
      if (until === undefined) return 0;
      if (until > now()) return Math.ceil((until - now()) / 1000);
      blocked.delete(address);
      return 0;
    },
    async failed(address: string): Promise<void> {
      const key = `gw:fail:${address}`;
      try {
        const replies = await redis.multi().incr(key).pexpire(key, windowMs, 'NX').pttl(key).exec();
        const count = Number(replies?.[0]?.[1]);
        if (count < limit) return;
        // Forget the oldest entry rather than grow without bound.
        const oldest = blocked.keys().next().value;
        if (blocked.size >= maxTracked && oldest !== undefined) blocked.delete(oldest);
        blocked.set(address, now() + Math.max(Number(replies?.[2]?.[1]), 0));
      } catch {
        // Protection only: without Redis, requests are handled as before.
      }
    },
  };
}

export type FailureGuard = ReturnType<typeof createFailureGuard>;
