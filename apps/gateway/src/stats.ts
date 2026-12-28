import type { StatRow } from '@gateflow/db';
import { emptyHistogram, latencyBucket } from '@gateflow/shared';

export type Outcome = 'ok' | 'limited' | 'clientError' | 'serverError';

export interface Sample {
  apiId: string;
  route: string;
  outcome: Outcome;
  /** Only for requests that reached the upstream; rejections would flatter the figure. */
  latencyMs?: number | undefined;
}

const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

/** Path segments that look like IDs, so /orders/1 and /orders/2 count as one route. */
const isIdentifier = (part: string) =>
  /^\d+$/.test(part) || part.includes('@') || part.length > 24 || /^(?=.*\d)[\w-]{8,}$/.test(part);

export function routeLabel(method: string, rawPath: string): string {
  let path: string;
  try {
    path = decodeURIComponent(rawPath || '/');
  } catch {
    return '(other)';
  }
  const parts = path.split('/').filter(Boolean);
  const shown = parts.slice(0, 4).map((part) => (isIdentifier(part) ? ':id' : part));
  if (parts.length > 4) shown.push('…');
  // NUL cannot be stored in a text column.
  const label = `${METHODS.has(method) ? method : 'OTHER'} /${shown.join('/')}`;
  return label.replaceAll('\0', '').slice(0, 120);
}

interface Options {
  save: (row: StatRow) => Promise<void>;
  onError: (error: unknown, lost: number) => void;
  now?: () => number;
  /** Bounds on memory and table growth, whatever paths clients invent. */
  maxRoutesPerMinute?: number;
  maxRows?: number;
}

/** Adds requests up in memory, so recording costs no database work per request. */
export function createStats(options: Options) {
  const { save, onError, now = Date.now, maxRoutesPerMinute = 100, maxRows = 5000 } = options;
  let rows = new Map<string, StatRow>();
  let routes = new Map<string, number>();

  function rowFor(apiId: string, route: string): StatRow | undefined {
    const minute = now() - (now() % 60_000);
    const scope = `${apiId} ${String(minute)}`;
    let key = `${scope} ${route}`;
    let label = route;
    if (!rows.has(key)) {
      const count = routes.get(scope) ?? 0;
      if (count >= maxRoutesPerMinute) {
        label = '(other)';
        key = `${scope} ${label}`;
      } else {
        routes.set(scope, count + 1);
      }
    }
    let row = rows.get(key);
    if (!row && rows.size < maxRows) {
      row = {
        apiId,
        minute: new Date(minute),
        route: label,
        ok: 0,
        limited: 0,
        clientError: 0,
        serverError: 0,
        latencyCount: 0,
        latencySum: 0,
        histogram: emptyHistogram(),
      };
      rows.set(key, row);
    }
    return row;
  }

  return {
    record({ apiId, route, outcome, latencyMs }: Sample): void {
      const row = rowFor(apiId, route);
      if (!row) return;
      row[outcome]++;
      if (latencyMs !== undefined) {
        const i = latencyBucket(latencyMs);
        row.histogram[i] = (row.histogram[i] ?? 0) + 1;
        row.latencyCount++;
        row.latencySum += latencyMs;
      }
    },

    /**
     * A row whose write fails is dropped, not retried: it may have been applied,
     * and counting traffic twice is worse than losing a few seconds of it.
     */
    async flush(): Promise<void> {
      const pending = [...rows.values()];
      rows = new Map();
      routes = new Map();
      for (const [i, row] of pending.entries()) {
        try {
          await save(row);
        } catch (error) {
          onError(error, pending.length - i);
          return;
        }
      }
    },
  };
}

export type Stats = ReturnType<typeof createStats>;
