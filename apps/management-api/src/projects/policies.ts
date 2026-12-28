import type { Database } from '@gateflow/db';
import { algorithmNames, ruleProblem, type AlgorithmName } from '@gateflow/rate-limiter';
import { AppError } from '@gateflow/shared';
import { z } from 'zod';

export const MAX_POLICIES = 20;

const whole = z.number().int().positive();

export const policySchema = z.strictObject({
  name: z.string().trim().min(1, 'Enter a name.').max(60),
  algorithm: z.enum(algorithmNames as [AlgorithmName]),
  limit: whole,
  windowMs: whole,
  burst: whole.nullable().default(null),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).nullable().default(null),
  pathPrefix: z
    .string()
    .max(200)
    .regex(/^\/[^?#\s]*$/, 'Start with / and leave out the query string.')
    .nullable()
    .default(null),
  keyId: z.uuid().nullable().default(null),
});
export const togglePolicySchema = z.strictObject({ enabled: z.boolean() });

const fields = {
  id: true,
  name: true,
  algorithm: true,
  limit: true,
  windowMs: true,
  burst: true,
  method: true,
  pathPrefix: true,
  keyId: true,
  enabled: true,
} as const;

const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found.');

export function policyService(database: Database, onChange: (slug: string) => Promise<void>) {
  async function ownedApi(ownerId: string, projectId: string, apiId: string) {
    const api = await database.api.findFirst({
      where: { id: apiId, projectId, project: { ownerId } },
      select: { slug: true },
    });
    if (!api) throw notFound();
    return api;
  }

  return {
    async list(ownerId: string, projectId: string, apiId: string) {
      await ownedApi(ownerId, projectId, apiId);
      return database.policy.findMany({
        where: { apiId },
        orderBy: { createdAt: 'asc' },
        select: fields,
      });
    },

    async create(
      ownerId: string,
      projectId: string,
      apiId: string,
      input: z.infer<typeof policySchema>,
    ) {
      const api = await ownedApi(ownerId, projectId, apiId);
      const { algorithm, limit, windowMs, burst } = input;
      const problem = ruleProblem(algorithm, { limit, windowMs, ...(burst ? { burst } : {}) });
      if (problem) throw new AppError(400, 'INVALID_POLICY', problem);
      // The key must belong to this project, or a policy could reference someone else's.
      if (input.keyId) {
        const found = await database.apiKey.count({ where: { id: input.keyId, projectId } });
        if (found === 0) throw new AppError(400, 'INVALID_POLICY', 'Unknown API key.');
      }
      if ((await database.policy.count({ where: { apiId } })) >= MAX_POLICIES) {
        throw new AppError(409, 'LIMIT_REACHED', 'This API has too many policies.');
      }
      const policy = await database.policy.create({ data: { ...input, apiId }, select: fields });
      await onChange(api.slug);
      return policy;
    },

    async setEnabled(
      ownerId: string,
      projectId: string,
      apiId: string,
      id: string,
      enabled: boolean,
    ) {
      const api = await ownedApi(ownerId, projectId, apiId);
      const { count } = await database.policy.updateMany({
        where: { id, apiId },
        data: { enabled },
      });
      if (count === 0) throw notFound();
      await onChange(api.slug);
    },

    async remove(ownerId: string, projectId: string, apiId: string, id: string) {
      const api = await ownedApi(ownerId, projectId, apiId);
      const { count } = await database.policy.deleteMany({ where: { id, apiId } });
      if (count === 0) throw notFound();
      await onChange(api.slug);
    },
  };
}
