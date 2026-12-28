export interface GatewayHealth {
  status: 'ok' | 'degraded' | 'unreachable';
  checks: Record<string, string>;
}

/** Asked from the web server. Behind a load balancer this reaches one instance. */
export async function gatewayHealth(): Promise<GatewayHealth> {
  const base = process.env['GATEWAY_URL'] ?? 'http://localhost:8088';
  try {
    const res = await fetch(`${base}/health/ready`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    const body = (await res.json()) as GatewayHealth;
    return { status: body.status, checks: body.checks };
  } catch {
    return { status: 'unreachable', checks: {} };
  }
}
