import express, { type Express, type Router } from 'express';
import type { Logger } from 'pino';
import { errorHandler, notFound } from './http/errors.js';
import { requestLogger } from './http/logging.js';
import { healthRouter, type Check } from './routes/health.js';

export interface AppDependencies {
  logger: Logger;
  checks: Record<string, Check>;
  auth?: Router;
}

/** Builds the app without listening or connecting, so tests can inject fakes. */
export function createApp({ logger, checks, auth }: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger(logger));
  app.use(express.json({ limit: '100kb' }));
  app.use('/health', healthRouter(checks));
  if (auth) app.use('/api/auth', auth);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
