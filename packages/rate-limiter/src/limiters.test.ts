import { describe, expect, it } from 'vitest';
import {
  algorithmNames,
  algorithms,
  assertValidRule,
  createMemoryLimiter,
  type Algorithm,
  type AlgorithmName,
  type Rule,
} from './index.js';

const rule: Rule = { limit: 10, windowMs: 1000 };
const T = 1_000_000; // aligned to a window boundary

/** Sends `count` requests at one instant and reports how many were accepted. */
function burst(check: ReturnType<typeof createMemoryLimiter>, now: number, count: number) {
  return Array.from({ length: count }, () => check('k', now)).filter((d) => d.allowed).length;
}

describe.each(algorithmNames)('%s: shared contract', (name) => {
  const check = () => createMemoryLimiter(name, rule);

  it('accepts exactly the limit from a simultaneous burst', () => {
    expect(burst(check(), T, 25)).toBe(10);
  });

  it('keeps keys independent', () => {
    const limiter = check();
    burst(limiter, T, 25);
    expect(limiter('other', T).allowed).toBe(true);
  });

  it('gets the full allowance back after resetMs', () => {
    const limiter = check();
    burst(limiter, T, 9);
    const last = limiter('k', T);
    expect(burst(limiter, T + last.resetMs, 25)).toBe(10);
  });

  it('gives no extra allowance when the clock jumps backwards', () => {
    const limiter = check();
    burst(limiter, T, 10);
    expect(burst(limiter, T - 5000, 10)).toBe(0);
  });

  it('promises a retryAfterMs that is exact to the millisecond', () => {
    const algorithm = algorithms[name] as Algorithm<unknown>;
    let state: unknown;
    let now = T;
    let rejections = 0;
    // Irregular but repeatable traffic, with a limit that does not divide the window.
    for (let i = 0; i < 3000; i++) {
      now += (i * 7919) % 97;
      const step = algorithm(state, { limit: 7, windowMs: 1000 }, now);
      state = step.state;
      const { allowed, retryAfterMs } = step.decision;
      if (allowed) continue;
      rejections++;
      const at = (t: number) =>
        algorithm(structuredClone(state), { limit: 7, windowMs: 1000 }, t).decision.allowed;
      expect(at(now + retryAfterMs)).toBe(true);
      expect(at(now + retryAfterMs - 1)).toBe(false);
    }
    expect(rejections).toBeGreaterThan(100);
  });
});

/** Where the algorithms differ: 10 requests late in one window, 10 early in the next. */
describe('the window boundary', () => {
  const acrossBoundary = (name: AlgorithmName) => {
    const limiter = createMemoryLimiter(name, rule);
    return burst(limiter, T + 999, 10) + burst(limiter, T + 1000, 10);
  };

  it('lets a fixed window admit twice the limit within 1 ms', () => {
    expect(acrossBoundary('fixed_window')).toBe(20);
  });

  it.each(['sliding_log', 'sliding_counter', 'token_bucket', 'leaky_bucket'] as const)(
    '%s holds the limit',
    (name) => {
      expect(acrossBoundary(name)).toBe(10);
    },
  );
});

describe('algorithm details', () => {
  it('sliding log frees a slot exactly one window later', () => {
    const limiter = createMemoryLimiter('sliding_log', { limit: 1, windowMs: 1000 });
    limiter('k', T);
    expect(limiter('k', T + 999).allowed).toBe(false);
    expect(limiter('k', T + 1000).allowed).toBe(true);
  });

  it('sliding counter weighs the previous window by its overlap', () => {
    const limiter = createMemoryLimiter('sliding_counter', rule);
    burst(limiter, T, 10);
    // Halfway through the next window, half of those 10 still count.
    expect(burst(limiter, T + 1500, 25)).toBe(5);
  });

  it('sliding counter can over-admit when the previous window was bunched at its end', () => {
    const limiter = createMemoryLimiter('sliding_counter', rule);
    const early = burst(limiter, T + 999, 10);
    // 501 ms later both bursts fall inside one 1000 ms span, yet the estimate has
    // already forgotten half of the first one.
    expect(early + burst(limiter, T + 1500, 10)).toBe(15);
  });

  it('token bucket refills gradually and never above burst', () => {
    const limiter = createMemoryLimiter('token_bucket', { ...rule, burst: 3 });
    expect(burst(limiter, T, 9)).toBe(3);
    expect(burst(limiter, T + 200, 9)).toBe(2);
    expect(burst(limiter, T + 60_000, 9)).toBe(3);
  });

  it('leaky bucket spaces accepted requests evenly', () => {
    const limiter = createMemoryLimiter('leaky_bucket', { ...rule, burst: 4 });
    const decisions = Array.from({ length: 6 }, () => limiter('k', T));
    expect(decisions.filter((d) => d.allowed).map((d) => d.delayMs)).toEqual([0, 100, 200, 300]);
    expect(decisions[4]?.retryAfterMs).toBe(100);
  });

  it('rejects rules outside the supported range', () => {
    expect(() => {
      assertValidRule({ limit: 0, windowMs: 1000 });
    }).toThrow(RangeError);
    expect(() => {
      assertValidRule({ limit: 1, windowMs: 1.5 });
    }).toThrow(RangeError);
  });
});

/** Why Phase 8 needs atomic scripts: correct logic, wrong storage. */
describe('race condition', () => {
  it('over-admits when read and write are separate steps', async () => {
    let stored: { start: number; count: number } | undefined;
    const pause = () => new Promise((done) => setImmediate(done));

    async function gatewayRequest(): Promise<boolean> {
      const seen = stored; // GET
      await pause(); // network round trip: other gateways read the same value
      const { state, decision } = algorithms.fixed_window(seen, rule, T);
      stored = state; // SET
      return decision.allowed;
    }

    const results = await Promise.all(Array.from({ length: 50 }, gatewayRequest));
    expect(results.filter(Boolean)).toHaveLength(50); // the limit was 10
  });
});
