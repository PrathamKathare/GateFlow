import { createDatabase } from '@gateflow/db';
import { redactedPaths } from '@gateflow/http';
import { createRedisLimiter } from '@gateflow/rate-limiter';
import { CONFIG_CHANNEL } from '@gateflow/shared';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { createGateway } from './app.js';
import { createRouteCache } from './config-cache.js';
import { createForwarder } from './forward.js';
import { loadSettings } from './settings.js';

const settings = loadSettings(process.env);
const logger = pino({ level: settings.LOG_LEVEL, redact: redactedPaths });
const database = createDatabase(settings.DATABASE_URL);

const routes = createRouteCache(
  (slug) =>
    database.api.findUnique({
      where: { slug },
      select: { id: true, upstreamUrl: true, enabled: true, timeoutMs: true, failOpen: true },
    }),
  {
    onStale: (error) => {
      logger.warn({ err: error }, 'database unreachable, serving cached route');
    },
  },
);

const redis = new Redis(settings.REDIS_URL, {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  // Re-sending after a reconnect could count one request twice.
  autoResendUnfulfilledCommands: false,
  // Every request waits on this, so give up quickly.
  commandTimeout: 250,
});
// A subscribed connection cannot run other commands, so it gets its own.
const subscriber = new Redis(settings.REDIS_URL);
for (const client of [redis, subscriber]) {
  client.on('error', (error) => {
    logger.warn({ err: error }, 'redis connection error');
  });
}
// Messages sent while disconnected are lost, so start fresh after every (re)connect.
subscriber.on('ready', () => {
  routes.invalidate('*');
  subscriber.subscribe(CONFIG_CHANNEL).catch((error: unknown) => {
    logger.warn({ err: error }, 'could not subscribe to configuration changes');
  });
});
subscriber.on('message', (_channel, slug) => {
  routes.invalidate(slug);
});

const app = createGateway({
  logger,
  routes,
  limiter: createRedisLimiter(redis),
  policy: settings.policy,
  trustProxy: settings.trustProxy,
  instanceId: settings.INSTANCE_ID,
  forward: createForwarder({
    allowHosts: settings.allowHosts,
    maxBodyBytes: settings.MAX_BODY_BYTES,
  }),
  checks: {
    postgres: () => database.$queryRaw`SELECT 1`,
    redis: () => redis.ping(),
  },
});

const server = app.listen(settings.port, settings.GATEWAY_HOST, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'could not start');
    process.exit(1);
  }
  logger.info({ port: settings.port, host: settings.GATEWAY_HOST }, 'gateway listening');
});

function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    redis.disconnect();
    subscriber.disconnect();
    void database.$disconnect().then(() => process.exit(0));
  });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
