import type { AlgorithmName } from '@gateflow/rate-limiter';
import { describe, expect, it } from 'vitest';
import { algorithmNames, createRun, playback, totalRequests, type ScenarioId } from './simulation';

const finish = (name: AlgorithmName, scenario: ScenarioId) => {
  const run = createRun(name, scenario);
  run.sendUntil(totalRequests(scenario));
  return run;
};

const edge: Record<AlgorithmName, number> = {
  fixed_window: 2000,
  sliding_log: 1000,
  sliding_counter: 1010,
  token_bucket: 1020,
  leaky_bucket: 1020,
};

describe('simulation', () => {
  it.each(algorithmNames)('%s admits the limit from a burst of 5,000', (name) => {
    const run = finish(name, 'burst');
    expect([run.sent, run.allowed, run.rejected]).toEqual([5000, 1000, 4000]);
  });

  it.each(algorithmNames)('%s at the window edge', (name) => {
    expect(finish(name, 'edge').allowed).toBe(edge[name]);
  });

  it('gives the same totals however the requests are batched', () => {
    const run = createRun('token_bucket', 'edge');
    for (let sent = 0; sent <= 2000; sent += 7) run.sendUntil(sent);
    run.sendUntil(2000);
    expect(run.allowed).toBe(edge.token_bucket);
  });

  it('refills tokens and drains the leaky bucket as the clock moves', () => {
    const tokens = createRun('token_bucket', 'burst');
    tokens.sendUntil(5000);
    expect(tokens.view(1000)).toEqual({ kind: 'token_bucket', tokens: 100 });
    const leaky = createRun('leaky_bucket', 'burst');
    leaky.sendUntil(5000);
    expect(leaky.view(5000)).toMatchObject({ level: 500, maxDelayMs: 9990 });
  });

  it('drops log entries exactly one window old', () => {
    const run = finish('sliding_log', 'burst');
    expect(run.view(9999)).toMatchObject({ size: 1000 });
    expect(run.view(10_000)).toMatchObject({ size: 0 });
  });

  it('replays the edge scenario with a quiet gap between the two groups', () => {
    expect(playback('edge', 0)).toEqual({ sent: 0, clock: 9900, done: false });
    expect(playback('edge', 3500)).toMatchObject({ sent: 1000, done: false });
    expect(playback('edge', 60_000)).toEqual({ sent: 2000, clock: 10_100, done: true });
  });
});
