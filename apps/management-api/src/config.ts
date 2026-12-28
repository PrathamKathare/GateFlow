import { parsePort } from '@gateflow/shared';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  MANAGEMENT_API_PORT: z.string().optional(),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  TRUST_PROXY: z.enum(['false', 'loopback', 'uniquelocal']).default('false'),
  // Comma-separated host:port values that skip the private-address check. Development only.
  UPSTREAM_ALLOW_HOSTS: z.string().default(''),
  METRICS_PORT: z.coerce.number().int().min(0).max(65535).default(9465),
  METRICS_HOST: z.string().default('127.0.0.1'),
  API_KEY_SECRET: z.string().min(32),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
});

export function loadConfig(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Name the variables only: their values may contain passwords.
    const names = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  const { MANAGEMENT_API_PORT, ...rest } = result.data;
  return { ...rest, port: parsePort(MANAGEMENT_API_PORT, 4000) };
}
