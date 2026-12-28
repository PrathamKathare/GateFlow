import { createDatabase } from '@gateflow/db';
import { hashApiKey } from '@gateflow/shared/api-key';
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
const secret = 'test-secret-that-is-at-least-32-characters';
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
    apiKeySecret: secret,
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

interface Issued {
  key: string;
  record: { id: string; prefix: string };
}

async function workspace(email: string) {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/signup')
    .send({ email, password: 'a long test password' })
    .expect(201);
  const project = await agent.post('/api/projects').send({ name: 'Shop' }).expect(201);
  const base = `/api/projects/${(project.body as { project: { id: string } }).project.id}`;
  const api = await agent
    .post(`${base}/apis`)
    .send({ name: 'Orders', upstreamUrl: 'http://localhost:8001' })
    .expect(201);
  const apiId = (api.body as { api: { id: string } }).api.id;
  const issued = await agent.post(`${base}/keys`).send({ name: 'ci' }).expect(201);
  return {
    agent,
    base,
    policies: `${base}/apis/${apiId}/policies`,
    issued: issued.body as Issued,
  };
}

const policy = { name: 'writes', algorithm: 'token_bucket', limit: 5, windowMs: 60_000 };

describe('API keys', () => {
  it('returns the raw key once and stores only its hash', async () => {
    const { agent, base, issued } = await workspace('ada@example.test');
    const row = await database.apiKey.findUniqueOrThrow({ where: { id: issued.record.id } });
    expect(row.keyHash).toBe(hashApiKey(issued.key, secret));
    expect(JSON.stringify(row)).not.toContain(issued.key);

    const list = await agent.get(`${base}/keys`).expect(200);
    expect(list.text).not.toContain(issued.key);
    expect(list.text).not.toContain(row.keyHash);
  });

  it('rotates with a grace period, moving key policies to the new key', async () => {
    const { agent, base, policies, issued } = await workspace('ada@example.test');
    await agent
      .post(policies)
      .send({ ...policy, keyId: issued.record.id })
      .expect(201);

    const res = await agent
      .post(`${base}/keys/${issued.record.id}/rotate`)
      .send({ graceHours: 2 })
      .expect(201);
    const next = res.body as Issued;
    expect(next.key).not.toBe(issued.key);

    const old = await database.apiKey.findUniqueOrThrow({ where: { id: issued.record.id } });
    expect(old.expiresAt?.getTime()).toBeGreaterThan(Date.now() + 7_000_000);
    expect(await database.policy.findFirstOrThrow()).toMatchObject({ keyId: next.record.id });
    expect(old.replacedById).toBe(next.record.id);

    // The superseded key cannot be rotated again, and older keys follow a second rotation.
    await agent.post(`${base}/keys/${issued.record.id}/rotate`).send({}).expect(409);
    const third = await agent.post(`${base}/keys/${next.record.id}/rotate`).send({}).expect(201);
    const moved = await database.apiKey.findUniqueOrThrow({ where: { id: issued.record.id } });
    expect(moved.replacedById).toBe((third.body as Issued).record.id);
    const newest = await database.apiKey.findUniqueOrThrow({
      where: { id: (third.body as Issued).record.id },
    });
    expect(newest.lineageId).toBe(issued.record.id);
  });

  it('can replace a revoked replacement without extending the old key', async () => {
    const { agent, base, policies, issued } = await workspace('ada@example.test');
    await agent
      .post(policies)
      .send({ ...policy, keyId: issued.record.id })
      .expect(201);
    const rotate = `${base}/keys/${issued.record.id}/rotate`;
    const first = await agent.post(rotate).send({ graceHours: 1 }).expect(201);
    const lost = (first.body as Issued).record.id;
    await agent.delete(`${base}/keys/${lost}`).expect(204);

    const second = await agent.post(rotate).send({ graceHours: 100 }).expect(201);
    const old = await database.apiKey.findUniqueOrThrow({ where: { id: issued.record.id } });
    expect(old.expiresAt?.getTime()).toBeLessThan(Date.now() + 3_700_000);
    expect(await database.policy.findFirstOrThrow()).toMatchObject({
      keyId: (second.body as Issued).record.id,
    });
  });

  it('revokes', async () => {
    const { agent, base, issued } = await workspace('ada@example.test');
    await agent.delete(`${base}/keys/${issued.record.id}`).expect(204);
    const row = await database.apiKey.findUniqueOrThrow({ where: { id: issued.record.id } });
    expect(row.revokedAt).not.toBeNull();
    await agent.post(`${base}/keys/${issued.record.id}/rotate`).send({}).expect(404);
  });
});

describe('policies and ownership', () => {
  it("cannot touch another user's keys or policies", async () => {
    const ada = await workspace('ada@example.test');
    const eve = await workspace('eve@example.test');
    const id = ada.issued.record.id;

    await eve.agent.get(`${ada.base}/keys`).expect(404);
    await eve.agent.delete(`${ada.base}/keys/${id}`).expect(404);
    await eve.agent.delete(`${eve.base}/keys/${id}`).expect(404);
    await eve.agent.get(ada.policies).expect(404);
    await eve.agent.post(ada.policies).send(policy).expect(404);
    // Her own API, someone else's key.
    await eve.agent
      .post(eve.policies)
      .send({ ...policy, keyId: id })
      .expect(400);
  });

  it('rejects rules that cannot be enforced', async () => {
    const { agent, policies } = await workspace('ada@example.test');
    await agent
      .post(policies)
      .send({ ...policy, windowMs: 5 })
      .expect(400);
    await agent
      .post(policies)
      .send({ ...policy, algorithm: 'leaky_bucket', limit: 100 })
      .expect(400);
    await agent
      .post(policies)
      .send({ ...policy, pathPrefix: 'orders' })
      .expect(400);
  });
});
