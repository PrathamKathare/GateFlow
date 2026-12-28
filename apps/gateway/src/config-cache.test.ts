import { describe, expect, it, vi } from 'vitest';
import { createCache, type Route } from './config-cache.js';

const route: Route = {
  id: 'api-1',
  projectId: 'p1',
  requireKey: false,
  policies: [],
  failOpen: false,
  upstreamUrl: 'https://api.example.com',
  enabled: true,
  timeoutMs: 1000,
};

function setup() {
  let time = 0;
  const load = vi.fn<(slug: string) => Promise<Route | null>>(() => Promise.resolve(route));
  const cache = createCache<Route>(load, {
    ttlMs: 100,
    maxStaleMs: 500,
    maxEntries: 2,
    now: () => time,
  });
  return { load, cache, advance: (ms: number) => (time += ms) };
}

describe('route cache', () => {
  it('loads once per TTL, and shares concurrent misses', async () => {
    const { load, cache, advance } = setup();
    await Promise.all([cache.get('a'), cache.get('a'), cache.get('a')]);
    await cache.get('a');
    expect(load).toHaveBeenCalledTimes(1);
    advance(101);
    await cache.get('a');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reloads after an invalidation', async () => {
    const { load, cache } = setup();
    await cache.get('a');
    cache.invalidate('a');
    await cache.get('a');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not store a result that was invalidated while loading', async () => {
    const { load, cache } = setup();
    let finish: (value: Route) => void = () => undefined;
    load.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const first = cache.get('a');
    cache.invalidate('a');
    finish({ ...route, enabled: true });
    await first;
    load.mockResolvedValueOnce({ ...route, enabled: false });
    await expect(cache.get('a')).resolves.toMatchObject({ enabled: false });
  });

  it('serves a stale entry while the database is down, but not forever', async () => {
    const { load, cache, advance } = setup();
    await cache.get('a');
    load.mockRejectedValue(new Error('database down'));
    advance(200);
    await expect(cache.get('a')).resolves.toEqual(route);
    advance(400);
    await expect(cache.get('a')).rejects.toThrow('database down');
  });

  it('stays within its size limit', async () => {
    const { load, cache } = setup();
    for (const slug of ['a', 'b', 'c']) await cache.get(slug);
    await cache.get('a');
    expect(load).toHaveBeenCalledTimes(4);
  });
});
