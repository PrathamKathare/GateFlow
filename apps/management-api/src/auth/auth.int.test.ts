import { createDatabase } from '@gateflow/db';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl, testRedisUrl } from '../../../../tests/integration/env.js';
import { createApp } from '../app.js';
import { cookieSettings } from './middleware.js';
import { authRouter } from './routes.js';
import { hashToken } from './sessions.js';

const database = createDatabase(testDatabaseUrl);
const redis = new Redis(testRedisUrl);
const app = createApp({
  logger: pino({ level: 'silent' }),
  checks: {},
  auth: authRouter({
    database,
    redis,
    cookie: cookieSettings(false),
    webOrigin: 'http://localhost:3000',
  }),
});

const account = { email: 'ada@example.test', password: 'correct horse battery' };
const post = (path: string, body: object) => request(app).post(`/api/auth${path}`).send(body);
const me = (cookie: string) => request(app).get('/api/auth/me').set('cookie', cookie);

/** Returns the name=value part of the session cookie. */
function sessionCookie(res: request.Response): string {
  const [header] = res.get('set-cookie') ?? [];
  if (!header) throw new Error('no cookie was set');
  return header.split(';')[0] ?? '';
}

beforeEach(async () => {
  await database.user.deleteMany();
  await redis.flushdb();
});

afterAll(async () => {
  redis.disconnect();
  await database.$disconnect();
});

describe('signup', () => {
  it('creates an account and a session, storing no plaintext', async () => {
    const res = await post('/signup', account).expect(201);
    expect(res.body).toMatchObject({ user: { email: account.email } });
    expect(res.text).not.toContain('password');
    expect(res.get('set-cookie')?.[0]).toMatch(/HttpOnly.*SameSite=Lax/);

    const user = await database.user.findFirstOrThrow({ include: { sessions: true } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    const token = sessionCookie(res).split('=')[1] ?? '';
    expect(user.sessions[0]?.tokenHash).toBe(hashToken(token));
  });

  it('allows exactly one of two simultaneous signups for one email', async () => {
    const responses = await Promise.all([
      post('/signup', account),
      post('/signup', { ...account, email: ' ADA@example.test ' }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await database.user.count()).toBe(1);
  });

  it('rejects a short password', async () => {
    await post('/signup', { ...account, password: 'short' }).expect(400);
  });
});

describe('sessions', () => {
  it('logs in, identifies the user, and stops working after logout', async () => {
    await post('/signup', account).expect(201);
    const cookie = sessionCookie(await post('/login', account).expect(200));

    await me(cookie).expect(200);
    await request(app).post('/api/auth/logout').set('cookie', cookie).expect(204);
    // The old cookie is replayed on purpose: the server must refuse it.
    await me(cookie).expect(401);
  });

  it('refuses an expired session', async () => {
    const cookie = sessionCookie(await post('/signup', account).expect(201));
    await database.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await me(cookie).expect(401);
  });

  it('refuses a made-up cookie', async () => {
    await me('gf_session=forged').expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await post('/signup', account).expect(201);
    const wrong = await post('/login', { ...account, password: 'nope' }).expect(401);
    const unknown = await post('/login', { ...account, email: 'bob@example.test' }).expect(401);
    const strip = (res: request.Response) => (res.body as { error: { message: string } }).error;
    expect(strip(wrong).message).toBe(strip(unknown).message);
  });
});

describe('protections', () => {
  it('limits repeated guesses, even when they arrive together', async () => {
    const guesses = await Promise.all(
      Array.from({ length: 12 }, () => post('/login', { ...account, password: 'guess' })),
    );
    expect(guesses.filter((r) => r.status === 401)).toHaveLength(5);
    expect(guesses.filter((r) => r.status === 429)).toHaveLength(7);
    const blocked = guesses.find((r) => r.status === 429);
    expect(Number(blocked?.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('cannot be reset by forging X-Forwarded-For', async () => {
    const statuses: number[] = [];
    for (let i = 1; i <= 7; i++) {
      const res = await post('/login', account).set('x-forwarded-for', `10.0.0.${String(i)}`);
      statuses.push(res.status);
    }
    expect(statuses.slice(5)).toEqual([429, 429]);
  });

  it('refuses cross-site and form-encoded writes', async () => {
    await post('/signup', account).set('origin', 'https://evil.example').expect(403);
    await request(app).post('/api/auth/signup').type('form').send(account).expect(415);
    // An HTML form with no fields has an empty body but still declares its type.
    await request(app).post('/api/auth/logout').type('form').expect(415);
    expect(await database.user.count()).toBe(0);
  });
});
