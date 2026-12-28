import type { HealthStatus } from '@gateflow/shared';
import { Router } from 'express';

/** Resolves if the dependency is usable, rejects if not. */
export type Check = () => Promise<unknown>;

async function withTimeout(check: Check, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`timed out after ${String(ms)}ms`));
    }, ms);
  });
  try {
    await Promise.race([check(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function healthRouter(checks: Record<string, Check>, timeoutMs = 2000): Router {
  const router = Router();

  // Liveness: never touches dependencies, so a database outage does not cause restarts.
  router.get('/live', (_req, res) => {
    res.json({ service: 'management-api', status: 'ok' } satisfies HealthStatus);
  });

  // Readiness: should this instance receive traffic right now?
  router.get('/ready', async (req, res) => {
    const results = await Promise.all(
      Object.entries(checks).map(async ([name, check]) => {
        try {
          await withTimeout(check, timeoutMs);
          return [name, 'up'] as const;
        } catch (error) {
          // The reason goes to the log, not to the caller: it can reveal hostnames.
          req.log.warn({ err: error, dependency: name }, 'readiness check failed');
          return [name, 'down'] as const;
        }
      }),
    );
    const ok = results.every(([, state]) => state === 'up');
    res.status(ok ? 200 : 503).json({
      service: 'management-api',
      status: ok ? 'ok' : 'degraded',
      checks: Object.fromEntries(results),
    });
  });

  return router;
}
