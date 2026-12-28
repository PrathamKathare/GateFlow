import {
  errorHandler,
  healthRouter,
  notFound,
  requestLogger,
  traced,
  type Check,
} from '@gateflow/http';
import { AppError } from '@gateflow/shared';
import express, { type Express, type Response } from 'express';
import type { Logger } from 'pino';
import type { Authenticate } from './auth.js';
import type { Cache, Route } from './config-cache.js';
import type { FailureGuard } from './abuse.js';
import type { createForwarder } from './forward.js';
import type { GatewayMetrics } from './metrics.js';
import { matchingPath, selectPolicy } from './policy.js';
import { enforceLimit, type Limiter, type Policy } from './rate-limit.js';
import { routeLabel, type Outcome, type Stats } from './stats.js';

// /<slug><path>?<query>. The raw text is kept, so nothing is re-encoded on the way.
function outcomeOf(res: Response): Outcome {
  // The client left before an answer was sent.
  if (!res.writableFinished) return 'clientError';
  // Only the gateway's own refusal; a 429 from the upstream is an upstream answer.
  if (res.locals['rateLimited']) return 'limited';
  if (res.statusCode >= 500) return 'serverError';
  return res.statusCode >= 400 ? 'clientError' : 'ok';
}

const TARGET = /^\/([a-z0-9-]{1,64})(\/[^?#]*)?(\?.*)?$/;
// `.` and `..` segments, plain or percent-encoded, could escape the upstream's base path.
const DOT_SEGMENT = /(^|\/|%2f)(\.|%2e){1,2}($|\/|%2f)|\\|%5c/i;

interface Dependencies {
  logger: Logger;
  checks: Record<string, Check>;
  routes: Cache<Route>;
  authenticate: Authenticate;
  forward: ReturnType<typeof createForwarder>;
  limiter: Limiter;
  /** Applied when none of an API's own policies match. */
  defaultPolicy: Policy;
  /** Which proxies may tell us the client's address. */
  trustProxy?: false | 'loopback' | 'uniquelocal';
  /** Shown in a response header, to see which instance answered. */
  instanceId?: string | undefined;
  stats?: Pick<Stats, 'record'> | undefined;
  metrics?: GatewayMetrics | undefined;
  guard?: FailureGuard | undefined;
}

export function createGateway(deps: Dependencies): Express {
  const { logger, checks, routes, forward, authenticate, instanceId, metrics } = deps;
  const limiter: Limiter = async (name, key, rule) => {
    const began = performance.now();
    let failed = true;
    try {
      const decision = await traced('rate_limit', () => deps.limiter(name, key, rule));
      failed = false;
      return decision;
    } finally {
      metrics?.limiter((performance.now() - began) / 1000, failed);
    }
  };
  const app = express();
  const refuseAbuse = (address: string, res: Response) => {
    const wait = deps.guard?.retryAfter(address) ?? 0;
    if (wait === 0) return;
    res.setHeader('retry-after', wait);
    throw new AppError(429, 'TOO_MANY_FAILURES', 'Too many failed requests. Try again later.');
  };
  app.disable('x-powered-by');
  app.set('trust proxy', deps.trustProxy ?? false);
  if (instanceId) {
    app.use((_req, res, next) => {
      res.setHeader('x-gateway-instance', instanceId);
      next();
    });
  }
  app.use(requestLogger(logger));
  // Slugs always carry a random suffix, so none can collide with /health.
  app.use('/health', healthRouter('gateway', checks));

  // No body parser: bodies are streamed straight through.
  app.use((req, res, next) =>
    traced('gateway.request', async () => {
      const began = performance.now();
      const match = TARGET.exec(req.url);
      const [, slug, path = '', query = ''] = match ?? [];
      if (!slug) {
        next();
        return;
      }
      if (DOT_SEGMENT.test(path)) {
        throw new AppError(400, 'INVALID_PATH', 'The request path is not allowed.');
      }
      const address = req.ip ?? 'unknown';
      refuseAbuse(address, res);
      const route = await traced('route', () => routes.get(slug)).catch((error: unknown) => {
        req.log.error({ err: error }, 'could not load route');
        throw new AppError(503, 'GATEWAY_UNAVAILABLE', 'Please try again shortly.');
      });
      // A disabled API looks the same as a missing one.
      if (!route?.enabled) {
        await deps.guard?.failed(address);
        next();
        return;
      }
      let forwarded = false;
      res.once('close', () => {
        const outcome = outcomeOf(res);
        const elapsed = performance.now() - began;
        metrics?.request(outcome, elapsed / 1000);
        deps.stats?.record({
          apiId: route.id,
          // Callers without a valid key do not get to create route names.
          route: res.statusCode === 401 && !forwarded ? '(refused)' : routeLabel(req.method, path),
          outcome,
          latencyMs: forwarded && res.writableFinished ? elapsed : undefined,
        });
      });
      const key = route.requireKey
        ? await traced('authenticate', () =>
            authenticate(req.headers['x-api-key'], route.projectId),
          ).catch(async (error: unknown) => {
            if (error instanceof AppError && error.status === 401) {
              await deps.guard?.failed(address);
            }
            throw error;
          })
        : undefined;
      const matched = selectPolicy(route.policies, {
        method: req.method,
        path: matchingPath(path),
        keyId: key?.policyKeyId,
      });
      const policy = matched
        ? {
            algorithm: matched.algorithm,
            rule: {
              limit: matched.limit,
              windowMs: matched.windowMs,
              ...(matched.burst ? { burst: matched.burst } : {}),
            },
          }
        : deps.defaultPolicy;
      // Each policy counts separately, per key when there is one, else per address.
      const caller = key ? `key:${key.counterId}` : `ip:${req.ip ?? 'unknown'}`;
      const counter = `${matched?.id ?? route.id}:${caller}`;
      if (!(await enforceLimit(limiter, policy, counter, route.failOpen, req, res))) return;
      forwarded = true;
      try {
        await traced('upstream', () =>
          forward(
            req,
            res,
            route,
            `${path}${query}`,
            String(res.getHeader('x-request-id')),
            req.ip ?? 'unknown',
          ),
        );
      } catch (error) {
        if (error instanceof AppError && (error.status === 502 || error.status === 504)) {
          metrics?.upstreamError(error.status === 504 ? 'timeout' : 'unreachable');
        }
        throw error;
      }
    }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
