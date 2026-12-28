import { defineConfig } from '@playwright/test';
import process from 'node:process';

// Needs PostgreSQL, Redis and the sample upstream: `pnpm infra:up`. Uses installed Edge,
// so no browser download; set E2E_CHANNEL=chrome to use Chrome instead.
const service = (command: string, url: string) => ({
  command,
  url,
  reuseExistingServer: true,
  timeout: 120_000,
});

export default defineConfig({
  testDir: '.',
  // One account signs up and works through the product in order.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    channel: process.env['E2E_CHANNEL'] ?? 'msedge',
    trace: 'retain-on-failure',
  },
  // `start`, not `dev`: tsx's watch mode never finishes starting when launched by another process.
  webServer: [
    service('pnpm --filter @gateflow/management-api start', 'http://localhost:4000/health/live'),
    service('pnpm --filter @gateflow/gateway start', 'http://localhost:8088/health/live'),
    service('pnpm --filter @gateflow/web dev', 'http://localhost:3000/login'),
  ],
});
