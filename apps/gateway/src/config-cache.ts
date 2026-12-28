import type { PolicyRecord } from './policy.js';

export interface Route {
  projectId: string;
  requireKey: boolean;
  policies: PolicyRecord[];
  id: string;
  /** What to do when the rate limiter is unreachable: allow, or reject. */
  failOpen: boolean;
  upstreamUrl: string;
  enabled: boolean;
  timeoutMs: number;
}

interface Options {
  ttlMs?: number;
  /** How old an entry may be and still be served while the database is unreachable. */
  maxStaleMs?: number;
  maxEntries?: number;
  now?: () => number;
  onStale?: (error: unknown) => void;
}

/**
 * Keeps route configuration in memory so most requests never touch the database.
 * Unknown slugs are cached too, within a size limit, so guessing cannot flood it.
 */
export function createCache<T>(load: (key: string) => Promise<T | null>, options: Options = {}) {
  const { ttlMs = 10_000, maxStaleMs = 300_000, maxEntries = 10_000 } = options;
  const now = options.now ?? Date.now;
  const entries = new Map<string, { value: T | null; loadedAt: number }>();
  const loading = new Map<string, Promise<T | null>>();
  // Bumped on every invalidation, so a load that began earlier is not stored.
  let generation = 0;

  async function refresh(slug: string): Promise<T | null> {
    const startedAt = generation;
    try {
      const value = await load(slug);
      if (startedAt === generation) {
        const oldest = entries.size >= maxEntries ? entries.keys().next().value : undefined;
        if (oldest !== undefined) entries.delete(oldest);
        entries.set(slug, { value, loadedAt: now() });
      }
      return value;
    } catch (error) {
      const stale = entries.get(slug);
      if (!stale || now() - stale.loadedAt > maxStaleMs) throw error;
      options.onStale?.(error);
      return stale.value;
    }
  }

  return {
    get(slug: string): Promise<T | null> {
      const entry = entries.get(slug);
      if (entry && now() - entry.loadedAt < ttlMs) return Promise.resolve(entry.value);

      // Requests that miss together share one database query.
      let pending = loading.get(slug);
      if (!pending) {
        pending = refresh(slug).finally(() => {
          if (loading.get(slug) === pending) loading.delete(slug);
        });
        loading.set(slug, pending);
      }
      return pending;
    },

    /** `*` forgets everything. */
    invalidate(slug: string): void {
      generation++;
      if (slug === '*') {
        entries.clear();
        loading.clear();
      } else {
        entries.delete(slug);
        loading.delete(slug);
      }
    },
  };
}

export type Cache<T> = ReturnType<typeof createCache<T>>;
