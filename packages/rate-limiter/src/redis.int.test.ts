import { Redis } from 'ioredis';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { testRedisUrl } from '../../../tests/integration/env.js';
import { algorithmNames, createMemoryLimiter, createRedisLimiter } from './index.js';

// Three connections stand in for three gateway instances.
const clients = [0, 1, 2].map(() => new Redis(testRedisUrl));
const gateways = clients.map((client) => createRedisLimiter(client));
const [first] = gateways;
const [redis] = clients;
if (!first || !redis) throw new Error('setup failed');

beforeEach(async () => {
  await redis.flushdb();
});
afterAll(() => {
  for (const client of clients) client.disconnect();
});

describe.each(algorithmNames)('%s in Redis', (name) => {
  it('decides exactly as the pure function does', async () => {
    const rule = { limit: 7, windowMs: 60_000, burst: 5 };
    const memory = createMemoryLimiter(name, rule);
    let now = 1_800_000_000_000;
    for (let i = 0; i < 400; i++) {
      // Irregular gaps, including repeats of the same instant and a backwards jump.
      now += i % 50 === 49 ? -3000 : (i * 7919) % 11_003 > 6000 ? (i * 104_729) % 17_000 : 0;
      expect(await first(name, 'k', rule, now), `step ${String(i)}`).toEqual(memory('k', now));
    }
  });

  it('admits exactly the limit across three instances at once', async () => {
    const rule = { limit: 50, windowMs: 60_000 };
    const decisions = await Promise.all(
      Array.from({ length: 300 }, (_, i) => (gateways[i % 3] ?? first)(name, 'k', rule)),
    );
    // A fixed window may roll over mid-test, which would legitimately admit a second batch.
    const admitted = decisions.filter((d) => d.allowed).length;
    if (name === 'fixed_window') expect([50, 100]).toContain(admitted);
    else expect(admitted).toBe(50);
  });

  it('expires idle keys', async () => {
    await first(name, 'k', { limit: 5, windowMs: 1000 });
    const [key] = await redis.keys('rl:*');
    expect(await redis.pttl(key ?? '')).toBeGreaterThan(0);
  });
});
