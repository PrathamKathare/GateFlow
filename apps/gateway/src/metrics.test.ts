import { createRegistry, serveMetrics } from '@gateflow/http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { gatewayMetrics } from './metrics.js';

describe('gateway metrics', () => {
  it('serves counts on their own port and nothing else', async () => {
    const registry = createRegistry('gateway');
    const metrics = gatewayMetrics(registry, () => false);
    metrics.request('limited', 0.002);
    metrics.upstreamError('timeout');
    metrics.limiter(0.001, true);

    const server = serveMetrics(registry, 0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
    const body = await (await fetch(`${base}/metrics`)).text();
    expect(body).toContain('gateway_requests_total{outcome="limited",service="gateway"} 1');
    expect(body).toContain('gateway_upstream_errors_total{reason="timeout",service="gateway"} 1');
    expect(body).toContain('gateway_limiter_errors_total{service="gateway"} 1');
    expect(body).toContain('gateway_redis_up{service="gateway"} 0');
    expect((await fetch(base)).status).toBe(404);
    server.close();
  });
});
