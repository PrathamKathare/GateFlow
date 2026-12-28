import { Redis } from 'ioredis';
import { afterAll, describe, expect, it } from 'vitest';
import { createFailureGuard } from './abuse.js';

const redis = new Redis(process.env['REDIS_URL'] ?? 'redis://localhost:6379');
const address = `test-${String(Date.now())}`;

afterAll(async () => {
  await redis.del(`gw:fail:${address}`);
  redis.disconnect();
});

describe('failure guard', () => {
  it('blocks after the limit, counting across instances', async () => {
    const first = createFailureGuard(redis, { limit: 3 });
    const second = createFailureGuard(redis, { limit: 3 });
    await first.failed(address);
    await first.failed(address);
    expect(first.retryAfter(address)).toBe(0);
    await second.failed(address);
    expect(second.retryAfter(address)).toBeGreaterThan(0);
    expect(await redis.pttl(`gw:fail:${address}`)).toBeGreaterThan(0);
  });
});
