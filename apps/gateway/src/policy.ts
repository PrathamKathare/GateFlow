import type { AlgorithmName } from '@gateflow/rate-limiter';
import { AppError } from '@gateflow/shared';

export interface PolicyRecord {
  id: string;
  algorithm: AlgorithmName;
  limit: number;
  windowMs: number;
  burst: number | null;
  method: string | null;
  pathPrefix: string | null;
  keyId: string | null;
}

/**
 * The form of a path used for matching. Upstreams usually treat /%6Frders and
 * //orders as /orders, so matching the raw text would let a client dodge a limit.
 */
export function matchingPath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath || '/').replace(/\/{2,}/g, '/');
  } catch {
    throw new AppError(400, 'INVALID_PATH', 'The request path is not allowed.');
  }
}

/** Prefixes match whole segments: /orders covers /orders/7 but not /orders-old. */
function underPrefix(path: string, prefix: string): boolean {
  // Case is ignored: many upstreams (Express among them) treat /ORDERS as /orders.
  const base = prefix.replace(/\/+$/, '').toLowerCase();
  const lower = path.toLowerCase();
  return lower === base || lower.startsWith(`${base}/`);
}

interface Call {
  method: string;
  path: string;
  keyId: string | undefined;
}

/**
 * Exactly one policy applies: the most specific match. In order: names this key,
 * longer path prefix, names the method, then the stricter rate.
 */
export function selectPolicy(policies: PolicyRecord[], call: Call): PolicyRecord | undefined {
  const matches = policies.filter(
    (p) =>
      (p.keyId === null || p.keyId === call.keyId) &&
      // A HEAD request does the work of a GET.
      (p.method === null || p.method === (call.method === 'HEAD' ? 'GET' : call.method)) &&
      (p.pathPrefix === null || underPrefix(call.path, p.pathPrefix)),
  );
  return matches.sort(
    (a, b) =>
      Number(b.keyId !== null) - Number(a.keyId !== null) ||
      (b.pathPrefix?.length ?? 0) - (a.pathPrefix?.length ?? 0) ||
      Number(b.method !== null) - Number(a.method !== null) ||
      a.limit / a.windowMs - b.limit / b.windowMs ||
      a.id.localeCompare(b.id),
  )[0];
}
