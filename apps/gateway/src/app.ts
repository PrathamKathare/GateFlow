import { errorHandler, healthRouter, notFound, requestLogger, type Check } from '@gateflow/http';
import { AppError } from '@gateflow/shared';
import express, { type Express } from 'express';
import type { Logger } from 'pino';
import type { RouteCache } from './config-cache.js';
import type { createForwarder } from './forward.js';

// /<slug><path>?<query>. The raw text is kept, so nothing is re-encoded on the way.
const TARGET = /^\/([a-z0-9-]{1,64})(\/[^?#]*)?(\?.*)?$/;
// `.` and `..` segments, plain or percent-encoded, could escape the upstream's base path.
const DOT_SEGMENT = /(^|\/|%2f)(\.|%2e){1,2}($|\/|%2f)|\\|%5c/i;

interface Dependencies {
  logger: Logger;
  checks: Record<string, Check>;
  routes: RouteCache;
  forward: ReturnType<typeof createForwarder>;
}

export function createGateway({ logger, checks, routes, forward }: Dependencies): Express {
  const app = express();
  app.disable('x-powered-by');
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
    await forward(req, res, route, `${path}${query}`, String(res.getHeader('x-request-id')));
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
