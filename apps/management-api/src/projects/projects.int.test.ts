import { createDatabase } from '@gateflow/db';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl, testRedisUrl } from '../../../../tests/integration/env.js';
import { createApp } from '../app.js';
import { cookieSettings } from '../auth/middleware.js';
import { authRouter } from '../auth/routes.js';
import { projectRouter } from './routes.js';

const database = createDatabase(testDatabaseUrl);
const redis = new Redis(testRedisUrl);
const shared = {
  database,
  redis,
  cookie: cookieSettings(false),
  webOrigin: 'http://localhost:3000',
};
const app = createApp({
  logger: pino({ level: 'silent' }),
  checks: {},
  auth: authRouter(shared),
  projects: projectRouter({
    ...shared,
    upstreamAllowHosts: ['localhost:8001'],
    apiKeySecret: 'test-secret-that-is-at-least-32-characters',
  }),
});

beforeEach(async () => {
  await database.user.deleteMany();
  await redis.flushdb();
});
afterAll(async () => {
  redis.disconnect();
  await database.$disconnect();
});

/** A signed-up user whose requests keep their cookie. */
async function signedIn(email: string) {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/signup')
    .send({ email, password: 'a long test password' })
    .expect(201);
  return agent;
}

type Agent = Awaited<ReturnType<typeof signedIn>>;

async function createProject(agent: Agent): Promise<string> {
  const res = await agent.post('/api/projects').send({ name: 'Shop' }).expect(201);
  return (res.body as { project: { id: string } }).project.id;
}

const api = { name: 'Orders API', upstreamUrl: 'http://localhost:8001/' };

async function createApi(agent: Agent, projectId: string) {
  const res = await agent.post(`/api/projects/${projectId}/apis`).send(api).expect(201);
  return (res.body as { api: { id: string; slug: string; upstreamUrl: string } }).api;
}

describe('projects and APIs', () => {
  it('creates, updates, disables and deletes', async () => {
    const ada = await signedIn('ada@example.test');
    const projectId = await createProject(ada);
    const created = await createApi(ada, projectId);
    expect(created.slug).toMatch(/^orders-api-[0-9a-f]{8}$/);
    expect(created.upstreamUrl).toBe('http://localhost:8001');

    const path = `/api/projects/${projectId}/apis/${created.id}`;
    const res = await ada.patch(path).send({ enabled: false }).expect(200);
    expect(res.body).toMatchObject({ api: { enabled: false, name: 'Orders API' } });

    await ada.delete(path).expect(204);
    await ada.delete(`/api/projects/${projectId}`).expect(204);
    expect(await database.api.count()).toBe(0);
  });

  it('hides everything from other users and from anonymous callers', async () => {
    const ada = await signedIn('ada@example.test');
    const eve = await signedIn('eve@example.test');
    const projectId = await createProject(ada);
    const { id } = await createApi(ada, projectId);
    const project = `/api/projects/${projectId}`;

    await eve.get(`${project}/apis`).expect(404);
    await eve.post(`${project}/apis`).send(api).expect(404);
    await eve.patch(project).send({ name: 'Mine' }).expect(404);
    await eve.patch(`${project}/apis/${id}`).send({ enabled: false }).expect(404);
    await eve.delete(`${project}/apis/${id}`).expect(404);
    await eve.delete(project).expect(404);
    // Her own project ID combined with another user's API ID must not work either.
    const eves = await createProject(eve);
    await eve.delete(`/api/projects/${eves}/apis/${id}`).expect(404);
    await request(app).get('/api/projects').expect(401);

    expect(await database.api.findUnique({ where: { id } })).toMatchObject({ enabled: true });
  });

  it('refuses internal upstreams on create and on update', async () => {
    const ada = await signedIn('ada@example.test');
    const projectId = await createProject(ada);
    const { id } = await createApi(ada, projectId);
    const bad = { upstreamUrl: 'http://169.254.169.254' };
    await ada
      .post(`/api/projects/${projectId}/apis`)
      .send({ name: 'x', ...bad })
      .expect(400);
    await ada.patch(`/api/projects/${projectId}/apis/${id}`).send(bad).expect(400);
  });

  it('lets signed-in users change settings while Redis is unreachable', async () => {
    const ada = await signedIn('ada@example.test');
    const projectId = await createProject(ada);
    const { id } = await createApi(ada, projectId);

    // Nothing listens on port 1, so every command fails.
    const offline = new Redis('redis://127.0.0.1:1', {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
    });
    offline.on('error', () => undefined);
    const degraded = createApp({
      logger: pino({ level: 'silent' }),
      checks: {},
      auth: authRouter({ ...shared, redis: offline }),
      projects: projectRouter({
        ...shared,
        redis: offline,
        upstreamAllowHosts: [],
        apiKeySecret: 'test-secret-that-is-at-least-32-characters',
      }),
    });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.test', password: 'a long test password' });
    const cookie = login.get('set-cookie')?.[0] ?? '';

    await request(degraded)
      .patch(`/api/projects/${projectId}/apis/${id}`)
      .set('cookie', cookie)
      .send({ failOpen: true })
      .expect(200);
    // Sign-in stays closed: it protects passwords.
    await request(degraded)
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'x' })
      .expect(503);
    offline.disconnect();
  });

  it('rejects unknown fields and malformed IDs', async () => {
    const ada = await signedIn('ada@example.test');
    await ada.post('/api/projects').send({ name: 'x', ownerId: 'someone' }).expect(400);
    await ada.get('/api/projects/not-a-uuid/apis').expect(404);
  });
});
