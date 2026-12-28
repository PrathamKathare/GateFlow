import type { Database } from './index.js';

/** Traffic for one API, route and minute. */
export interface StatRow {
  apiId: string;
  minute: Date;
  route: string;
  ok: number;
  limited: number;
  clientError: number;
  serverError: number;
  latencyCount: number;
  latencySum: number;
  histogram: number[];
}

/**
 * Adds to whatever is already stored, in one statement, so several gateways can
 * report the same minute without overwriting each other. Nothing is written for
 * an API that has since been deleted.
 */
export async function addStats(database: Database, row: StatRow): Promise<void> {
  await database.$executeRaw`
    INSERT INTO request_stats AS s
      (api_id, minute, route, ok, limited, client_error, server_error,
       latency_count, latency_sum, histogram)
    SELECT ${row.apiId}::uuid, ${row.minute}::timestamptz, ${row.route}, ${row.ok}::int,
           ${row.limited}::int, ${row.clientError}::int, ${row.serverError}::int,
           ${row.latencyCount}::int, ${row.latencySum}::float8, ${row.histogram}::int[]
    WHERE EXISTS (SELECT 1 FROM apis WHERE id = ${row.apiId}::uuid)
    ON CONFLICT (api_id, minute, route) DO UPDATE SET
      ok = s.ok + excluded.ok,
      limited = s.limited + excluded.limited,
      client_error = s.client_error + excluded.client_error,
      server_error = s.server_error + excluded.server_error,
      latency_count = s.latency_count + excluded.latency_count,
      latency_sum = s.latency_sum + excluded.latency_sum,
      histogram = ARRAY(SELECT a + b FROM unnest(s.histogram, excluded.histogram) AS t(a, b))
  `;
}
