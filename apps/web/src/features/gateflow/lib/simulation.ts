import type { AlgorithmName, Algorithm, Rule } from '@gateflow/rate-limiter';
// File by file: the package's own index pulls in the Redis client's side of things.
import { fixedWindow, type FixedWindowState } from '@gateflow/rate-limiter/fixed-window';
import { leakyBucket, type LeakyBucketState } from '@gateflow/rate-limiter/leaky-bucket';
import { slidingCounter, type SlidingCounterState } from '@gateflow/rate-limiter/sliding-counter';
import { slidingLog, type SlidingLogState } from '@gateflow/rate-limiter/sliding-log';
import { tokenBucket, type TokenBucketState } from '@gateflow/rate-limiter/token-bucket';

/*
 * A virtual clock driving the product's own algorithm functions. Nothing here reads real
 * time, so the page and the tests get the same answers. A 10 s window is used because
 * GateFlow refuses a leaky bucket that would hold a request for more than 30 s.
 */
const algorithms = {
  fixed_window: fixedWindow,
  sliding_log: slidingLog,
  sliding_counter: slidingCounter,
  token_bucket: tokenBucket,
  leaky_bucket: leakyBucket,
} satisfies Record<AlgorithmName, unknown>;

export const algorithmNames = Object.keys(algorithms) as AlgorithmName[];

export const LIMIT = 1000;
export const WINDOW_MS = 10_000;
export const RULE: Rule = { limit: LIMIT, windowMs: WINDOW_MS, burst: LIMIT };

export type ScenarioId = 'burst' | 'edge';

export const SCENARIOS: Record<
  ScenarioId,
  { label: string; summary: string; groups: readonly { at: number; count: number }[] }
> = {
  burst: {
    label: 'Burst',
    summary: '5,000 requests at the same instant. Limit 1,000 per 10 s.',
    groups: [{ at: 0, count: 5000 }],
  },
  edge: {
    label: 'Window edge',
    summary: '1,000 requests just before a window ends (0.99), 1,000 just after (1.01).',
    groups: [
      { at: WINDOW_MS * 0.99, count: 1000 },
      { at: WINDOW_MS * 1.01, count: 1000 },
    ],
  },
};

export const totalRequests = (scenario: ScenarioId) =>
  SCENARIOS[scenario].groups.reduce((sum, group) => sum + group.count, 0);

export type StateView =
  | { kind: 'fixed_window'; windows: [number, number]; active: number }
  | { kind: 'sliding_log'; entries: { at: number; count: number }[]; size: number }
  | { kind: 'sliding_counter'; previous: number; current: number; weight: number }
  | { kind: 'token_bucket'; tokens: number }
  | { kind: 'leaky_bucket'; level: number; maxDelayMs: number };

export function createRun(name: AlgorithmName, scenario: ScenarioId) {
  const algorithm = algorithms[name] as Algorithm<unknown>;
  const { groups } = SCENARIOS[scenario];
  const windows: [number, number] = [0, 0];
  let state: unknown;
  let sent = 0;
  let allowed = 0;
  let maxDelayMs = 0;

  /** The virtual time at which request number `index` arrives. */
  const arrival = (index: number) => {
    let before = 0;
    for (const group of groups) {
      before += group.count;
      if (index < before) return group.at;
    }
    return groups.at(-1)?.at ?? 0;
  };

  return {
    get sent() {
      return sent;
    },
    get allowed() {
      return allowed;
    },
    get rejected() {
      return sent - allowed;
    },

    /** Decides every request up to number `target`, and says how the new ones fared. */
    sendUntil(target: number) {
      const outcomes: boolean[] = [];
      for (const end = Math.min(target, totalRequests(scenario)); sent < end; sent += 1) {
        const result = algorithm(state, RULE, arrival(sent));
        state = result.state;
        outcomes.push(result.decision.allowed);
        if (result.decision.allowed) {
          allowed += 1;
          maxDelayMs = Math.max(maxDelayMs, result.decision.delayMs);
        }
        if (name === 'fixed_window') {
          const { start, count } = state as FixedWindowState;
          windows[start < WINDOW_MS ? 0 : 1] = count;
        }
      }
      return outcomes;
    },

    /** What the algorithm is holding, as it would read at virtual time `now`. */
    view(now: number): StateView {
      const start = now - (now % WINDOW_MS);
      switch (name) {
        case 'fixed_window':
          return { kind: name, windows: [...windows], active: now < WINDOW_MS ? 0 : 1 };
        case 'sliding_log': {
          const live = ((state ?? []) as SlidingLogState).filter((at) => at > now - WINDOW_MS);
          const counts = new Map<number, number>();
          for (const at of live) counts.set(at, (counts.get(at) ?? 0) + 1);
          return {
            kind: name,
            entries: [...counts].map(([at, count]) => ({ at, count })),
            size: live.length,
          };
        }
        case 'sliding_counter': {
          const saved = state as SlidingCounterState | undefined;
          const same = saved?.start === start;
          return {
            kind: name,
            current: same ? saved.current : 0,
            previous: same
              ? saved.previous
              : saved?.start === start - WINDOW_MS
                ? saved.current
                : 0,
            weight: 1 - (now - start) / WINDOW_MS,
          };
        }
        case 'token_bucket': {
          const saved = state as TokenBucketState | undefined;
          const units = saved
            ? saved.units + Math.max(0, now - saved.updatedAt) * LIMIT
            : LIMIT * WINDOW_MS;
          return { kind: name, tokens: Math.min(LIMIT, units / WINDOW_MS) };
        }
        case 'leaky_bucket': {
          const saved = state as LeakyBucketState | undefined;
          const backlog = saved
            ? Math.max(0, saved.backlog - Math.max(0, now - saved.updatedAt) * LIMIT)
            : 0;
          return { kind: name, level: backlog / WINDOW_MS, maxDelayMs };
        }
      }
    },
  };
}

export type Run = ReturnType<typeof createRun>;

const SEND_MS = 2600;
const GAP_MS = 1800;

/** Maps animation time to how many requests have arrived and what the virtual clock reads. */
export function playback(scenario: ScenarioId, elapsed: number) {
  const { groups } = SCENARIOS[scenario];
  let time = elapsed;
  let before = 0;
  for (const [index, group] of groups.entries()) {
    if (time < SEND_MS) {
      const sent = before + Math.floor((group.count * time) / SEND_MS);
      return { sent, clock: group.at, done: false };
    }
    time -= SEND_MS;
    before += group.count;
    const next = groups[index + 1];
    if (!next) break;
    // Nothing arrives while the clock moves on, slowly enough to watch the window change.
    if (time < GAP_MS) {
      return {
        sent: before,
        clock: group.at + ((next.at - group.at) * time) / GAP_MS,
        done: false,
      };
    }
    time -= GAP_MS;
  }
  return { sent: before, clock: groups.at(-1)?.at ?? 0, done: true };
}
