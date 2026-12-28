import type { Database } from '@gateflow/db';
import { AppError, CONFIG_CHANNEL } from '@gateflow/shared';
import cookieParser from 'cookie-parser';
import { Router, type Request } from 'express';
import type { Redis } from 'ioredis';
import { currentUser, requireAuth, type CookieSettings } from '../auth/middleware.js';
import { csrfProtection } from '../http/csrf.js';
import { rateLimit } from '../http/rate-limit.js';
import { parseInput } from '../http/validate.js';
import { createApiSchema, idSchema, projectSchema, updateApiSchema } from './schemas.js';
import { projectService } from './service.js';

export interface ProjectDependencies {
  database: Database;
  redis: Redis;
  cookie: CookieSettings;
  webOrigin: string;
  upstreamAllowHosts: readonly string[];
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
  const service = projectService(database, deps.upstreamAllowHosts, async (slug) => {
    await redis.publish(CONFIG_CHANNEL, slug).catch(() => undefined);
  });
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

  return router;
}
