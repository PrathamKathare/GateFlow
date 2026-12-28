import { createDatabase } from '@gateflow/db';
import { createRegistry, httpMetrics, redactedPaths, serveMetrics } from '@gateflow/http';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { createApp } from './app.js';
import { cookieSettings } from './auth/middleware.js';
import { authRouter } from './auth/routes.js';
import { loadConfig } from './config.js';
import { projectRouter } from './projects/routes.js';

const config = loadConfig(process.env);
const logger = pino({ level: config.LOG_LEVEL, redact: redactedPaths });
const database = createDatabase(config.DATABASE_URL);

// Fail quickly while Redis is away instead of queueing commands behind a reconnect.
const redis = new Redis(config.REDIS_URL, {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  commandTimeout: 1000,
});
redis.on('error', (error) => {
  logger.warn({ err: error }, 'redis connection error');
});

const registry = createRegistry('management-api');
if (config.METRICS_PORT) serveMetrics(registry, config.METRICS_PORT, config.METRICS_HOST);

const app = createApp({
  logger,
  metrics: httpMetrics(registry),
  trustProxy: config.TRUST_PROXY === 'false' ? false : config.TRUST_PROXY,
  auth: authRouter({
    database,
    redis,
    cookie: cookieSettings(config.NODE_ENV === 'production'),
    webOrigin: config.WEB_ORIGIN,
  }),
  projects: projectRouter({
    database,
    redis,
    cookie: cookieSettings(config.NODE_ENV === 'production'),
    webOrigin: config.WEB_ORIGIN,
    apiKeySecret: config.API_KEY_SECRET,
    upstreamAllowHosts: config.UPSTREAM_ALLOW_HOSTS.split(',').filter(Boolean),
  }),
  checks: {
    postgres: () => database.$queryRaw`SELECT 1`,
    redis: () => redis.ping(),
  },
});

const server = app.listen(config.port, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'could not start');
    process.exit(1);
  }
  logger.info({ port: config.port }, 'management API listening');
});

server.headersTimeout = 10_000;
server.requestTimeout = 30_000;

// Expired sessions are already refused; this stops them piling up.
setInterval(
  () => {
    database.session
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch((error: unknown) => {
        logger.warn({ err: error }, 'could not remove expired sessions');
      });
  },
  60 * 60 * 1000,
).unref();

/** Finish in-flight requests, then release connections. */
function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    redis.disconnect();
    void database.$disconnect().then(() => process.exit(0));
  });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
