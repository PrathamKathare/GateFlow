import { addStats, createDatabase } from '@gateflow/db';
import {
  createRegistry,
  redactedPaths,
  serveMetrics,
  startTracing,
  traceFields,
} from '@gateflow/http';
import { createRedisLimiter } from '@gateflow/rate-limiter';
import { CONFIG_CHANNEL, LAST_USED_HASH } from '@gateflow/shared';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { createFailureGuard } from './abuse.js';
import { createGateway } from './app.js';
import { createAuthenticator, type KeyRecord } from './auth.js';
import { createCache, type Route } from './config-cache.js';
import { createForwarder } from './forward.js';
import { gatewayMetrics } from './metrics.js';
import type { PolicyRecord } from './policy.js';
import { loadSettings } from './settings.js';
import { createStats } from './stats.js';

const settings = loadSettings(process.env);
const logger = pino({ level: settings.LOG_LEVEL, redact: redactedPaths, mixin: traceFields });
const stopTracing = startTracing('gateway', settings.OTEL_EXPORTER_OTLP_ENDPOINT);
const database = createDatabase(settings.DATABASE_URL);

const onStale = (error: unknown) => {
  logger.warn({ err: error }, 'database unreachable, serving cached configuration');
};

const routes = createCache<Route>(
  async (slug) => {
    const api = await database.api.findUnique({
      where: { slug },
      select: {
        id: true,
        projectId: true,
        upstreamUrl: true,
        enabled: true,
        timeoutMs: true,
        failOpen: true,
        requireKey: true,
        policies: {
          where: { enabled: true },
          select: {
            id: true,
            algorithm: true,
            limit: true,
            windowMs: true,
            burst: true,
            method: true,
            pathPrefix: true,
            keyId: true,
          },
        },
      },
    });
    // The management API only stores known algorithm names.
    return api && { ...api, policies: api.policies as PolicyRecord[] };
  },
  { onStale },
);

// A shorter stale window than for routes: this decides who is let in.
const keys = createCache<KeyRecord>(
  (keyHash) =>
    database.apiKey.findUnique({
      where: { keyHash },
      select: {
        id: true,
        projectId: true,
        expiresAt: true,
        revokedAt: true,
        replacedById: true,
        lineageId: true,
      },
    }),
  { onStale, maxStaleMs: 60_000 },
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
  keys.invalidate('*');
  subscriber.subscribe(CONFIG_CHANNEL).catch((error: unknown) => {
    logger.warn({ err: error }, 'could not subscribe to configuration changes');
  });
});
subscriber.on('message', (_channel, slug) => {
  routes.invalidate(slug);
  // `*` covers key revocation and rotation.
  if (slug === '*') keys.invalidate('*');
});

// Record usage at most once a minute per key, so it costs almost nothing.
const recorded = new Map<string, number>();
function onUse(keyId: string): void {
  const now = Date.now();
  if (now - (recorded.get(keyId) ?? 0) < 60_000) return;
  recorded.set(keyId, now);
  redis.hset(LAST_USED_HASH, keyId, now).catch(() => recorded.delete(keyId));
}

const stats = createStats({
  save: (row) => addStats(database, row),
  onError: (error, lost) => {
    logger.warn({ err: error, lostRows: lost }, 'could not save traffic statistics');
  },
});
setInterval(() => void stats.flush(), 10_000).unref();

const registry = createRegistry('gateway');
const metrics = gatewayMetrics(registry, () => redis.status === 'ready');
if (settings.METRICS_PORT) {
  serveMetrics(registry, settings.METRICS_PORT, settings.GATEWAY_HOST);
}

const app = createGateway({
  logger,
  stats,
  metrics,
  guard: createFailureGuard(redis, { limit: settings.AUTH_FAILURE_LIMIT }),
  routes,
  limiter: createRedisLimiter(redis),
  defaultPolicy: settings.defaultPolicy,
  authenticate: createAuthenticator({ secret: settings.API_KEY_SECRET, keys, onUse }),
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

// Cut off clients that send a request very slowly to hold connections open.
server.headersTimeout = 10_000;
server.requestTimeout = 35_000;

function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    redis.disconnect();
    subscriber.disconnect();
    void stats
      .flush()
      .then(() => database.$disconnect())
      .then(stopTracing)
      .then(() => process.exit(0));
  });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
