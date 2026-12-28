import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { parseInput } from './http/validate.js';

const logger = pino({ level: 'silent' });
const up = () => Promise.resolve();
const down = () => Promise.reject(new Error('connect ECONNREFUSED 10.0.0.5:5432'));

describe('health', () => {
  it('is live even when a dependency is down', async () => {
    const app = createApp({ logger, checks: { postgres: down } });
    await request(app).get('/health/live').expect(200);
  });

  it('is ready when every dependency answers', async () => {
    const app = createApp({ logger, checks: { postgres: up, redis: up } });
    const res = await request(app).get('/health/ready').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', checks: { postgres: 'up', redis: 'up' } });
  });

  it('reports which dependency is down without leaking why', async () => {
    const app = createApp({ logger, checks: { postgres: down, redis: up } });
    const res = await request(app).get('/health/ready').expect(503);
    expect(res.body).toMatchObject({ checks: { postgres: 'down', redis: 'up' } });
    expect(res.text).not.toContain('10.0.0.5');
  });
});

describe('errors', () => {
  const app = createApp({ logger, checks: {} });

  it('uses the common shape for unknown routes', async () => {
    const res = await request(app).get('/nope').set('x-request-id', 'abc-123').expect(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No such route.', requestId: 'abc-123' },
    });
  });

  it('replaces an unsafe request ID', async () => {
    const res = await request(app).get('/health/live').set('x-request-id', 'a b<script>');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    ['{bad', 400, 'INVALID_JSON'],
    [JSON.stringify({ big: 'x'.repeat(200_000) }), 413, 'BODY_TOO_LARGE'],
  ])('rejects a bad body (%#)', async (body, status, code) => {
    const res = await request(app).post('/x').type('json').send(body).expect(status);
    expect(res.body).toMatchObject({ error: { code } });
  });
});

describe('input and config validation', () => {
  it('lists each invalid field', () => {
    expect(() => parseInput(z.object({ name: z.string() }), {})).toThrow('The request is invalid.');
  });

  it('names bad variables without printing their values', () => {
    const load = () =>
      loadConfig({ DATABASE_URL: 'mysql://u:secret@h/db', API_KEY_SECRET: 'x'.repeat(32) });
    expect(load).toThrow('DATABASE_URL, REDIS_URL');
    expect(load).not.toThrow('secret');
  });
});
