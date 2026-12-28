import { addStats, createDatabase, type StatRow } from '@gateflow/db';
import { emptyHistogram } from '@gateflow/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../../../tests/integration/env.js';
import { analyticsService } from './analytics.js';

const database = createDatabase(testDatabaseUrl);
const NOW = Date.parse('2030-01-01T12:00:30Z');
const summarise = analyticsService(database, () => NOW);

beforeEach(async () => {
  await database.user.deleteMany();
});
afterAll(async () => {
  await database.$disconnect();
});

async function seed(email: string) {
  const user = await database.user.create({ data: { email, passwordHash: 'x' } });
  const project = await database.project.create({ data: { ownerId: user.id, name: 'Shop' } });
  const api = await database.api.create({
    data: { projectId: project.id, name: 'Orders', slug: email, upstreamUrl: 'http://x.test' },
  });
  return { user, project, api };
}

/** Ten requests: eight fine, one limited, one failed. Nine were timed at about 20 ms. */
function row(apiId: string, overrides: Partial<StatRow> = {}): StatRow {
  const histogram = emptyHistogram();
  histogram[2] = 9;
  return {
    apiId,
    minute: new Date('2030-01-01T11:59:00Z'),
    route: 'GET /orders',
    ok: 8,
    limited: 1,
    clientError: 0,
    serverError: 1,
    latencyCount: 9,
    latencySum: 180,
    histogram,
    ...overrides,
  };
}

describe('statistics', () => {
  it('adds concurrent reports of the same minute together', async () => {
    const { api } = await seed('ada@example.test');
    await Promise.all(Array.from({ length: 6 }, () => addStats(database, row(api.id))));
    const stored = await database.requestStat.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ ok: 48, limited: 6, latencyCount: 54, latencySum: 1080 });
    expect(stored[0]?.histogram[2]).toBe(54);
  });

  it('writes nothing for an API that no longer exists', async () => {
    await addStats(database, row('00000000-0000-7000-8000-000000000000'));
    expect(await database.requestStat.count()).toBe(0);
  });

  it('summarises the chosen range', async () => {
    const { user, project, api } = await seed('ada@example.test');
    await addStats(database, row(api.id));
    await addStats(database, row(api.id, { route: 'GET /other' }));
    // Too old for the last hour.
    await addStats(database, row(api.id, { minute: new Date('2030-01-01T09:00:00Z') }));

    const result = await summarise(user.id, project.id, { range: '1h' });
    expect(result.totals).toMatchObject({
      total: 20,
      ok: 16,
      limited: 2,
      serverError: 2,
      errorRate: 0.1,
      averageMs: 20,
    });
    expect(result.totals.p95Ms).toBeGreaterThan(10);
    expect(result.totals.p95Ms).toBeLessThanOrEqual(25);
    expect(result.series).toHaveLength(60);
    expect(result.series.at(-2)).toMatchObject({ ok: 16 });
    expect(result.routes).toHaveLength(2);
    expect(result.routes[0]).toMatchObject({ api: 'Orders', requests: 10, averageMs: 20 });

    expect((await summarise(user.id, project.id, { range: '24h' })).totals.total).toBe(30);
  });

  it("never includes another user's traffic", async () => {
    const ada = await seed('ada@example.test');
    const eve = await seed('eve@example.test');
    await addStats(database, row(ada.api.id));

    await expect(summarise(eve.user.id, ada.project.id, { range: '1h' })).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      summarise(eve.user.id, eve.project.id, { range: '1h', apiId: ada.api.id }),
    ).rejects.toMatchObject({ status: 404 });
    expect((await summarise(eve.user.id, eve.project.id, { range: '1h' })).totals.total).toBe(0);
  });
});
