import type { Database } from '@gateflow/db';
import { AppError, emptyHistogram, percentile } from '@gateflow/shared';
import { z } from 'zod';

const MINUTE = 60;
export const ranges = {
  '1h': { seconds: 3600, bucketSeconds: MINUTE },
  '24h': { seconds: 24 * 3600, bucketSeconds: 15 * MINUTE },
  '7d': { seconds: 7 * 24 * 3600, bucketSeconds: 120 * MINUTE },
} as const;

export const analyticsQuerySchema = z.strictObject({
  range: z.enum(['1h', '24h', '7d']).default('1h'),
  apiId: z.uuid().optional(),
});

interface Counts {
  ok: number;
  limited: number;
  clientError: number;
  serverError: number;
}

const noCounts = (): Counts => ({ ok: 0, limited: 0, clientError: 0, serverError: 0 });
const totalOf = (c: Counts) => c.ok + c.limited + c.clientError + c.serverError;

export function analyticsService(database: Database, now: () => number = Date.now) {
  return async function summarise(
    ownerId: string,
    projectId: string,
    { range, apiId }: z.infer<typeof analyticsQuerySchema>,
  ) {
    // Ownership is part of the query: only the caller's APIs can be summed.
    const project = await database.project.findFirst({
      where: { id: projectId, ownerId },
      select: { apis: { select: { id: true, name: true } } },
    });
    const apis = project?.apis.filter((api) => !apiId || api.id === apiId);
    if (!apis || (apiId && apis.length === 0)) {
      throw new AppError(404, 'NOT_FOUND', 'Not found.');
    }

    const { seconds, bucketSeconds } = ranges[range];
    const step = bucketSeconds * 1000;
    const last = Math.floor(now() / step) * step;
    const first = last - (seconds / bucketSeconds - 1) * step;
    const since = new Date(first);
    const ids = apis.map((api) => api.id);
    const interval = `${String(bucketSeconds)} seconds`;

    const [counts, latencies, routes] = await Promise.all([
      database.$queryRaw<(Counts & { time: Date })[]>`
        SELECT date_bin(${interval}::interval, minute, TIMESTAMPTZ '2000-01-01Z') AS time,
               sum(ok)::int AS ok, sum(limited)::int AS limited,
               sum(client_error)::int AS "clientError", sum(server_error)::int AS "serverError"
        FROM request_stats
        WHERE api_id = ANY(${ids}::uuid[]) AND minute >= ${since}
        GROUP BY 1`,
      database.$queryRaw<{ time: Date; bucket: number; count: number; sum: number | null }[]>`
        SELECT date_bin(${interval}::interval, minute, TIMESTAMPTZ '2000-01-01Z') AS time,
               h.bucket::int AS bucket, sum(h.count)::int AS count,
               sum(latency_sum) FILTER (WHERE h.bucket = 1)::float8 AS sum
        FROM request_stats, unnest(histogram) WITH ORDINALITY AS h(count, bucket)
        WHERE api_id = ANY(${ids}::uuid[]) AND minute >= ${since}
        GROUP BY 1, 2`,
      database.$queryRaw<
        {
          apiId: string;
          route: string;
          requests: number;
          limited: number;
          errors: number;
          latencySum: number;
          latencyCount: number;
        }[]
      >`
        SELECT api_id AS "apiId", route,
               sum(ok + limited + client_error + server_error)::int AS requests,
               sum(limited)::int AS limited,
               sum(client_error + server_error)::int AS errors,
               sum(latency_sum)::float8 AS "latencySum",
               sum(latency_count)::int AS "latencyCount"
        FROM request_stats
        WHERE api_id = ANY(${ids}::uuid[]) AND minute >= ${since}
        GROUP BY api_id, route
        ORDER BY requests DESC, route
        LIMIT 10`,
    ]);

    const histograms = new Map<number, number[]>();
    const overall = emptyHistogram();
    let latencySum = 0;
    for (const { time, bucket, count, sum } of latencies) {
      const histogram = histograms.get(time.getTime()) ?? emptyHistogram();
      histograms.set(time.getTime(), histogram);
      // SQL array positions start at 1.
      histogram[bucket - 1] = count;
      overall[bucket - 1] = (overall[bucket - 1] ?? 0) + count;
      latencySum += sum ?? 0;
    }

    const byTime = new Map(counts.map((row) => [row.time.getTime(), row]));
    const totals = noCounts();
    let peak = 0;
    // Quiet periods have no rows, so every step is filled in here.
    const series = Array.from({ length: seconds / bucketSeconds }, (_, i) => {
      const time = first + i * step;
      const row = byTime.get(time) ?? noCounts();
      const point = {
        ok: row.ok,
        limited: row.limited,
        clientError: row.clientError,
        serverError: row.serverError,
      };
      for (const key of ['ok', 'limited', 'clientError', 'serverError'] as const) {
        totals[key] += point[key];
      }
      peak = Math.max(peak, totalOf(point));
      return {
        time: new Date(time).toISOString(),
        ...point,
        p95Ms: percentile(histograms.get(time) ?? [], 0.95),
      };
    });

    const total = totalOf(totals);
    const timed = overall.reduce((sum, n) => sum + n, 0);
    const names = new Map(apis.map((api) => [api.id, api.name]));
    return {
      range,
      bucketSeconds,
      totals: {
        ...totals,
        total,
        errorRate: total === 0 ? null : totals.serverError / total,
        peakPerSecond: peak / bucketSeconds,
        averageMs: timed === 0 ? null : Math.round(latencySum / timed),
        p95Ms: percentile(overall, 0.95),
        p99Ms: percentile(overall, 0.99),
      },
      series,
      routes: routes.map(({ apiId: id, latencySum: sum, latencyCount, ...route }) => ({
        ...route,
        api: names.get(id) ?? '',
        averageMs: latencyCount === 0 ? null : Math.round(sum / latencyCount),
      })),
    };
  };
}
