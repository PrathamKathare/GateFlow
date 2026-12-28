import type { StatRow } from '@gateflow/db';
import { describe, expect, it, vi } from 'vitest';
import { createStats, routeLabel } from './stats.js';

describe('routeLabel', () => {
  it.each([
    ['/orders/42', 'GET /orders/:id'],
    ['/users/ada%40example.test/posts', 'GET /users/:id/posts'],
    ['/k/01a2bdea-df52-7089-a15e-dc4365ac3a1a', 'GET /k/:id'],
    ['/a/b/c/d/e/f', 'GET /a/b/c/d/…'],
    ['', 'GET /'],
    ['/%zz', '(other)'],
  ])('labels %j as %s', (path, label) => {
    expect(routeLabel('GET', path)).toBe(label);
  });
});

describe('createStats', () => {
  const collect = (options: Partial<Parameters<typeof createStats>[0]> = {}) => {
    const saved: StatRow[] = [];
    const stats = createStats({
      save: (row) => {
        saved.push(row);
        return Promise.resolve();
      },
      onError: vi.fn(),
      now: () => 90_500,
      ...options,
    });
    return { saved, stats };
  };

  it('adds up requests per minute and times only the forwarded ones', async () => {
    const { saved, stats } = collect();
    stats.record({ apiId: 'a', route: 'GET /x', outcome: 'ok', latencyMs: 20 });
    stats.record({ apiId: 'a', route: 'GET /x', outcome: 'limited' });
    await stats.flush();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ ok: 1, limited: 1, latencyCount: 1, latencySum: 20 });
    expect(saved[0]?.minute.getTime()).toBe(60_000);

    await stats.flush();
    expect(saved).toHaveLength(1);
  });

  it('folds extra routes into one, so invented paths cannot grow without bound', async () => {
    const { saved, stats } = collect({ maxRoutesPerMinute: 2 });
    for (const route of ['a', 'b', 'c', 'd', 'a']) {
      stats.record({ apiId: 'x', route, outcome: 'ok' });
    }
    await stats.flush();
    expect(saved.map((r) => [r.route, r.ok])).toEqual([
      ['a', 2],
      ['b', 1],
      ['(other)', 2],
    ]);
  });

  it('does not retry a failed write', async () => {
    const save = vi.fn(() => Promise.reject(new Error('down')));
    const onError = vi.fn();
    const { stats } = collect({ save, onError });
    stats.record({ apiId: 'a', route: 'r', outcome: 'ok' });
    stats.record({ apiId: 'a', route: 's', outcome: 'ok' });
    await stats.flush();
    await stats.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.any(Error), 2);
  });
});
