import { existsSync } from 'node:fs';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { DATABASE_URL, REDIS_URL } = process.env;
if (!DATABASE_URL || !REDIS_URL) throw new Error('DATABASE_URL and REDIS_URL are required');

// Tests delete data, so they get their own database and Redis index.
const database = new URL(DATABASE_URL);
database.pathname = '/gateflow_test';
const redis = new URL(REDIS_URL);
redis.pathname = '/15';

export const testDatabaseUrl = database.href;
export const testRedisUrl = redis.href;
