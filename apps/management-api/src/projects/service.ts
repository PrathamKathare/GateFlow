import { randomBytes } from 'node:crypto';
import type { Database } from '@gateflow/db';
import { AppError } from '@gateflow/shared';
import { validateUpstreamUrl } from '@gateflow/shared/upstream';
import type { z } from 'zod';
import type { createApiSchema, updateApiSchema } from './schemas.js';

export const MAX_PROJECTS = 20;
export const MAX_APIS = 50;

// Also the answer for another user's resource, so existence is never revealed.
const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found.');
const limitReached = (what: string, max: number) =>
  new AppError(409, 'LIMIT_REACHED', `You can have at most ${String(max)} ${what}.`);

const apiFields = {
  id: true,
  name: true,
  slug: true,
  upstreamUrl: true,
  enabled: true,
  timeoutMs: true,
  failOpen: true,
  requireKey: true,
} as const;

/** A readable prefix plus random characters: unique without asking the user to choose. */
function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base.slice(0, 30) || 'api'}-${randomBytes(4).toString('hex')}`;
}

/** Every method takes the owner's ID and puts it in the query itself. */
export function projectService(
  database: Database,
  allowHosts: readonly string[],
  onChange: (slug: string) => Promise<void> = () => Promise.resolve(),
) {
  async function assertOwns(ownerId: string, projectId: string): Promise<void> {
    const found = await database.project.count({ where: { id: projectId, ownerId } });
    if (found === 0) throw notFound();
  }

  const checkUpstream = (url: string) => validateUpstreamUrl(url, { allowHosts });

  return {
    list: (ownerId: string) =>
      database.project.findMany({
        where: { ownerId },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true },
      }),

    async create(ownerId: string, name: string) {
      if ((await database.project.count({ where: { ownerId } })) >= MAX_PROJECTS) {
        throw limitReached('projects', MAX_PROJECTS);
      }
      return database.project.create({ data: { ownerId, name }, select: { id: true, name: true } });
    },

    async rename(ownerId: string, id: string, name: string) {
      const { count } = await database.project.updateMany({
        where: { id, ownerId },
        data: { name },
      });
      if (count === 0) throw notFound();
      return { id, name };
    },

    async remove(ownerId: string, id: string) {
      const { count } = await database.project.deleteMany({ where: { id, ownerId } });
      if (count === 0) throw notFound();
      await onChange('*');
    },

    async listApis(ownerId: string, projectId: string) {
      await assertOwns(ownerId, projectId);
      return database.api.findMany({
        where: { projectId },
        orderBy: { createdAt: 'asc' },
        select: apiFields,
      });
    },

    async createApi(ownerId: string, projectId: string, input: z.infer<typeof createApiSchema>) {
      await assertOwns(ownerId, projectId);
      if ((await database.api.count({ where: { projectId } })) >= MAX_APIS) {
        throw limitReached('APIs per project', MAX_APIS);
      }
      const upstreamUrl = await checkUpstream(input.upstreamUrl);
      return database.api.create({
        data: { ...input, upstreamUrl, projectId, slug: makeSlug(input.name) },
        select: apiFields,
      });
    },

    async updateApi(
      ownerId: string,
      projectId: string,
      id: string,
      input: z.infer<typeof updateApiSchema>,
    ) {
      const where = { id, projectId, project: { ownerId } };
      if ((await database.api.count({ where })) === 0) throw notFound();
      const { name, timeoutMs, enabled, upstreamUrl, failOpen, requireKey } = input;
      const api = await database.api.update({
        where: { id },
        data: {
          ...(name === undefined ? {} : { name }),
          ...(timeoutMs === undefined ? {} : { timeoutMs }),
          ...(enabled === undefined ? {} : { enabled }),
          ...(failOpen === undefined ? {} : { failOpen }),
          ...(requireKey === undefined ? {} : { requireKey }),
          ...(upstreamUrl === undefined ? {} : { upstreamUrl: await checkUpstream(upstreamUrl) }),
        },
        select: apiFields,
      });
      await onChange(api.slug);
      return api;
    },

    async removeApi(ownerId: string, projectId: string, id: string) {
      const { count } = await database.api.deleteMany({
        where: { id, projectId, project: { ownerId } },
      });
      if (count === 0) throw notFound();
      await onChange('*');
    },
  };
}
