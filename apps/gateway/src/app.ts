import { errorHandler, healthRouter, notFound, requestLogger, type Check } from '@gateflow/http';
import { AppError } from '@gateflow/shared';
import express, { type Express } from 'express';
import type { Logger } from 'pino';
import type { Authenticate } from './auth.js';
import type { Cache, Route } from './config-cache.js';
import type { createForwarder } from './forward.js';
import { matchingPath, selectPolicy } from './policy.js';
import { enforceLimit, type Limiter, type Policy } from './rate-limit.js';

// /<slug><path>?<query>. The raw text is kept, so nothing is re-encoded on the way.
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
}

export function createGateway(deps: Dependencies): Express {
  const { logger, checks, routes, forward, limiter, authenticate, instanceId } = deps;
  const app = express();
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
  app.use(async (req, res, next) => {
    const match = TARGET.exec(req.url);
    const [, slug, path = '', query = ''] = match ?? [];
    if (!slug) {
      next();
      return;
    }
    if (DOT_SEGMENT.test(path)) {
      throw new AppError(400, 'INVALID_PATH', 'The request path is not allowed.');
    }
    const route = await routes.get(slug).catch((error: unknown) => {
      req.log.error({ err: error }, 'could not load route');
      throw new AppError(503, 'GATEWAY_UNAVAILABLE', 'Please try again shortly.');
    });
    // A disabled API looks the same as a missing one.
    if (!route?.enabled) {
      next();
      return;
    }
    const key = route.requireKey
      ? await authenticate(req.headers['x-api-key'], route.projectId)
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
    await forward(
      req,
      res,
      route,
      `${path}${query}`,
      String(res.getHeader('x-request-id')),
      req.ip ?? 'unknown',
    );
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
