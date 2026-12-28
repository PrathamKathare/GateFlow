import express, { type Express, type Router } from 'express';
import type { Logger } from 'pino';
import { errorHandler, notFound } from './http/errors.js';
import { requestLogger } from './http/logging.js';
import { healthRouter, type Check } from './routes/health.js';

export interface AppDependencies {
  logger: Logger;
  checks: Record<string, Check>;
  auth?: Router;
  projects?: Router;
  /** Which proxy may tell us the client's address. None by default. */
  trustProxy?: false | 'loopback';
}

/** Builds the app without listening or connecting, so tests can inject fakes. */
export function createApp({
  logger,
  checks,
  auth,
  projects,
  trustProxy = false,
}: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  // X-Forwarded-For is client-controlled unless a proxy in front overwrites it.
  // The Next.js rewrite does not, so trusting it would let anyone reset their rate limit.
  app.set('trust proxy', trustProxy);
  app.use(requestLogger(logger));
  app.use(express.json({ limit: '100kb' }));
  app.use('/health', healthRouter(checks));
  if (auth) app.use('/api/auth', auth);
  if (projects) app.use('/api/projects', projects);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
