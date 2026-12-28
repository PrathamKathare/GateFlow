import type { Database } from '@gateflow/db';
import { AppError, CONFIG_CHANNEL, LAST_USED_HASH } from '@gateflow/shared';
import cookieParser from 'cookie-parser';
import { Router, type Request } from 'express';
import type { Redis } from 'ioredis';
import { currentUser, requireAuth, type CookieSettings } from '../auth/middleware.js';
import { csrfProtection } from '../http/csrf.js';
import { rateLimit } from '../http/rate-limit.js';
import { parseInput } from '../http/validate.js';
import { analyticsQuerySchema, analyticsService } from './analytics.js';
import { keyService } from './keys.js';
import { policySchema, policyService, togglePolicySchema } from './policies.js';
import {
  createApiSchema,
  idSchema,
  keySchema,
  projectSchema,
  rotateSchema,
  updateApiSchema,
} from './schemas.js';
import { projectService } from './service.js';

export interface ProjectDependencies {
  database: Database;
  redis: Redis;
  cookie: CookieSettings;
  webOrigin: string;
  upstreamAllowHosts: readonly string[];
  apiKeySecret: string;
}

/** A malformed ID is simply a resource that does not exist. */
function param(req: Request, name: string): string {
  const result = idSchema.safeParse(req.params[name]);
  if (!result.success) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  return result.data;
}

export function projectRouter(deps: ProjectDependencies): Router {
  const { database, redis, cookie, webOrigin } = deps;
  // Best effort: if Redis is down the change still saves, and gateway caches expire by TTL.
  const publish = async (slug: string) => {
    await redis.publish(CONFIG_CHANNEL, slug).catch(() => undefined);
  };
  const service = projectService(database, deps.upstreamAllowHosts, publish);
  const keys = keyService({
    database,
    secret: deps.apiKeySecret,
    // Usage times are a nicety: an unreachable Redis just shows them as unknown.
    lastUsed: (ids) => redis.hmget(LAST_USED_HASH, ...ids).catch(() => ids.map(() => null)),
    onChange: () => publish('*'),
  });
  const policies = policyService(database, publish);
  const summarise = analyticsService(database);
  const router = Router();

  router.use(csrfProtection(webOrigin), cookieParser(), requireAuth(database, cookie));

  // Writes can trigger DNS lookups and inserts, so cap them per user.
  const writeLimit = rateLimit({
    redis,
    prefix: 'mgmt:write',
    limit: 60,
    windowMs: 60_000,
    key: (_req, res) => currentUser(res).id,
    // Settings must stay changeable during a Redis outage, e.g. to switch an API to fail-open.
    failOpen: true,
  });
  router.use(async (req, res, next) => {
    if (req.method === 'GET') next();
    else await writeLimit(req, res, next);
  });

  router.get('/', async (_req, res) => {
    res.json({ projects: await service.list(currentUser(res).id) });
  });
  router.post('/', async (req, res) => {
    const { name } = parseInput(projectSchema, req.body);
    res.status(201).json({ project: await service.create(currentUser(res).id, name) });
  });
  router.patch('/:projectId', async (req, res) => {
    const id = param(req, 'projectId');
    const { name } = parseInput(projectSchema, req.body);
    res.json({ project: await service.rename(currentUser(res).id, id, name) });
  });
  router.delete('/:projectId', async (req, res) => {
    await service.remove(currentUser(res).id, param(req, 'projectId'));
    res.status(204).end();
  });

  router.get('/:projectId/apis', async (req, res) => {
    const apis = await service.listApis(currentUser(res).id, param(req, 'projectId'));
    res.json({ apis });
  });
  router.post('/:projectId/apis', async (req, res) => {
    const projectId = param(req, 'projectId');
    const input = parseInput(createApiSchema, req.body);
    res.status(201).json({ api: await service.createApi(currentUser(res).id, projectId, input) });
  });
  router.patch('/:projectId/apis/:apiId', async (req, res) => {
    const ids = [param(req, 'projectId'), param(req, 'apiId')] as const;
    const input = parseInput(updateApiSchema, req.body);
    res.json({ api: await service.updateApi(currentUser(res).id, ...ids, input) });
  });
  router.delete('/:projectId/apis/:apiId', async (req, res) => {
    const ids = [param(req, 'projectId'), param(req, 'apiId')] as const;
    await service.removeApi(currentUser(res).id, ...ids);
    res.status(204).end();
  });

  router.get('/:projectId/analytics', async (req, res) => {
    const query = parseInput(analyticsQuerySchema, req.query);
    res.json(await summarise(currentUser(res).id, param(req, 'projectId'), query));
  });

  router.get('/:projectId/keys', async (req, res) => {
    const list = await keys.list(currentUser(res).id, param(req, 'projectId'));
    res.json({ keys: list });
  });
  router.post('/:projectId/keys', async (req, res) => {
    const projectId = param(req, 'projectId');
    const { name } = parseInput(keySchema, req.body);
    res.status(201).json(await keys.create(currentUser(res).id, projectId, name));
  });
  router.post('/:projectId/keys/:keyId/rotate', async (req, res) => {
    const ids = [param(req, 'projectId'), param(req, 'keyId')] as const;
    const { graceHours } = parseInput(rotateSchema, req.body);
    res.status(201).json(await keys.rotate(currentUser(res).id, ...ids, graceHours));
  });
  router.delete('/:projectId/keys/:keyId', async (req, res) => {
    const ids = [param(req, 'projectId'), param(req, 'keyId')] as const;
    await keys.revoke(currentUser(res).id, ...ids);
    res.status(204).end();
  });

  const apiIds = (req: Request) => [param(req, 'projectId'), param(req, 'apiId')] as const;
  router.get('/:projectId/apis/:apiId/policies', async (req, res) => {
    res.json({ policies: await policies.list(currentUser(res).id, ...apiIds(req)) });
  });
  router.post('/:projectId/apis/:apiId/policies', async (req, res) => {
    const ids = apiIds(req);
    const input = parseInput(policySchema, req.body);
    res.status(201).json({ policy: await policies.create(currentUser(res).id, ...ids, input) });
  });
  router.patch('/:projectId/apis/:apiId/policies/:policyId', async (req, res) => {
    const ids = [...apiIds(req), param(req, 'policyId')] as const;
    const { enabled } = parseInput(togglePolicySchema, req.body);
    await policies.setEnabled(currentUser(res).id, ...ids, enabled);
    res.status(204).end();
  });
  router.delete('/:projectId/apis/:apiId/policies/:policyId', async (req, res) => {
    const ids = [...apiIds(req), param(req, 'policyId')] as const;
    await policies.remove(currentUser(res).id, ...ids);
    res.status(204).end();
  });

  return router;
}
