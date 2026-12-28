import { parsePort } from '@gateflow/shared';
import { z } from 'zod';

const schema = z.object({
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  GATEWAY_PORT: z.string().optional(),
  // Loopback by default: there is no API key or rate limit yet.
  GATEWAY_HOST: z.string().default('127.0.0.1'),
  MAX_BODY_BYTES: z.coerce.number().int().positive().max(50_000_000).default(1_000_000),
  UPSTREAM_ALLOW_HOSTS: z.string().default(''),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
});

export function loadSettings(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  const { GATEWAY_PORT, UPSTREAM_ALLOW_HOSTS, ...rest } = result.data;
  return {
    ...rest,
    port: parsePort(GATEWAY_PORT, 8088),
    allowHosts: UPSTREAM_ALLOW_HOSTS.split(',').filter(Boolean),
  };
}
