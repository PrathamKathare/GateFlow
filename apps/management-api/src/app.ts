import express, { type Express, type RequestHandler, type Router } from 'express';
import type { Logger } from 'pino';
import { errorHandler, healthRouter, notFound, requestLogger, type Check } from '@gateflow/http';

export interface AppDependencies {
  logger: Logger;
  checks: Record<string, Check>;
  auth?: Router;
  projects?: Router;
  /** Which proxy may tell us the client's address. None by default. */
  trustProxy?: false | 'loopback' | 'uniquelocal';
  metrics?: RequestHandler;
}

/** Builds the app without listening or connecting, so tests can inject fakes. */
export function createApp({
  logger,
  checks,
  auth,
  projects,
  trustProxy = false,
  metrics,
}: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  // X-Forwarded-For is client-controlled unless a proxy in front overwrites it.
  // The Next.js rewrite does not, so trusting it would let anyone reset their rate limit.
  app.set('trust proxy', trustProxy);
  app.use(requestLogger(logger));
  if (metrics) app.use(metrics);
  app.use(express.json({ limit: '100kb' }));
  app.use('/health', healthRouter('management-api', checks));
  if (auth) app.use('/api/auth', auth);
  if (projects) app.use('/api/projects', projects);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
