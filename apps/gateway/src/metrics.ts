import { LATENCY_SECONDS } from '@gateflow/http';
import { Counter, Gauge, Histogram, type Registry } from 'prom-client';
import type { Outcome } from './stats.js';

/** Operational metrics. Deliberately no API, path, key or client labels. */
export function gatewayMetrics(registry: Registry, redisUp: () => boolean) {
  const registers = [registry];
  const requests = new Counter({
    name: 'gateway_requests_total',
    help: 'Requests to a registered API, by outcome',
    labelNames: ['outcome'],
    registers,
  });
  const duration = new Histogram({
    name: 'gateway_request_duration_seconds',
    help: 'Time from arrival to the end of the response',
    labelNames: ['outcome'],
    buckets: LATENCY_SECONDS,
    registers,
  });
  const upstreamErrors = new Counter({
    name: 'gateway_upstream_errors_total',
    help: 'Requests the upstream did not answer',
    labelNames: ['reason'],
    registers,
  });
  const limiter = new Histogram({
    name: 'gateway_limiter_duration_seconds',
    help: 'Time to get a rate-limit decision from Redis',
    buckets: [0.0005, 0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25],
    registers,
  });
  const limiterErrors = new Counter({
    name: 'gateway_limiter_errors_total',
    help: 'Rate-limit decisions that failed',
    registers,
  });
  new Gauge({
    name: 'gateway_redis_up',
    help: '1 when the Redis connection is ready',
    registers,
    collect() {
      this.set(redisUp() ? 1 : 0);
    },
  });

  return {
    request(outcome: Outcome, seconds: number): void {
      requests.inc({ outcome });
      duration.observe({ outcome }, seconds);
    },
    upstreamError(reason: 'timeout' | 'unreachable'): void {
      upstreamErrors.inc({ reason });
    },
    limiter(seconds: number, failed: boolean): void {
      limiter.observe(seconds);
      if (failed) limiterErrors.inc();
    },
  };
}

export type GatewayMetrics = ReturnType<typeof gatewayMetrics>;
