import { execSync } from 'node:child_process';
import { testDatabaseUrl } from './env.js';

/** Creates the test database if needed and applies every migration to it. */
export default function setup(): void {
  execSync('pnpm --filter @gateflow/db exec prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
