export interface HealthStatus {
  service: string;
  status: 'ok' | 'degraded';
}

export function healthy(service: string): HealthStatus {
  return { service, status: 'ok' };
}
export { parsePort } from './port.js';
export { AppError, type ErrorBody } from './errors.js';
/** Redis channel carrying the slug of a changed API, or `*` to forget everything. */
export const CONFIG_CHANNEL = 'gateflow:config';
/** Redis hash of API key ID to the time it was last used (epoch milliseconds). */
export const LAST_USED_HASH = 'gateflow:key-last-used';
export { LATENCY_BOUNDS, emptyHistogram, latencyBucket, percentile } from './latency.js';
