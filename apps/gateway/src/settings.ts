import { algorithmNames, assertValidRule, type AlgorithmName } from '@gateflow/rate-limiter';
import { parsePort } from '@gateflow/shared';
import { z } from 'zod';

const schema = z.object({
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  GATEWAY_PORT: z.string().optional(),
  // Loopback by default: there is no API key or rate limit yet.
  GATEWAY_HOST: z.string().default('127.0.0.1'),
  MAX_BODY_BYTES: z.coerce.number().int().positive().max(50_000_000).default(1_000_000),
  UPSTREAM_ALLOW_HOSTS: z.string().default(''),
  TRUST_PROXY: z.enum(['false', 'loopback', 'uniquelocal']).default('false'),
  INSTANCE_ID: z.string().max(40).optional(),
  // One policy for every API until per-API policies exist.
  RATE_LIMIT_ALGORITHM: z.enum(algorithmNames as [AlgorithmName]).default('token_bucket'),
  RATE_LIMIT: z.coerce.number().int().default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().default(60_000),
  RATE_LIMIT_BURST: z.coerce.number().int().optional(),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
});

export function loadSettings(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  const {
    GATEWAY_PORT,
    UPSTREAM_ALLOW_HOSTS,
    RATE_LIMIT_ALGORITHM: algorithm,
    RATE_LIMIT: limit,
    RATE_LIMIT_WINDOW_MS: windowMs,
    RATE_LIMIT_BURST: burst = limit,
    TRUST_PROXY,
    ...rest
  } = result.data;
  const rule = { limit, windowMs, burst };
  assertValidRule(rule);
  // A leaky bucket holds requests open, so its longest wait has to be bounded.
  if (algorithm === 'leaky_bucket' && ((burst - 1) * windowMs) / limit > 30_000) {
    throw new Error('RATE_LIMIT_BURST would delay requests by more than 30 seconds');
  }
  return {
    ...rest,
    policy: { algorithm, rule },
    trustProxy: TRUST_PROXY === 'false' ? (false as const) : TRUST_PROXY,
    port: parsePort(GATEWAY_PORT, 8088),
    allowHosts: UPSTREAM_ALLOW_HOSTS.split(',').filter(Boolean),
  };
}
