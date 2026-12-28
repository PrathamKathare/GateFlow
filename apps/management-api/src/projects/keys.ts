import type { Database } from '@gateflow/db';
import { AppError } from '@gateflow/shared';
import { generateApiKey, hashApiKey } from '@gateflow/shared/api-key';

export const MAX_ACTIVE_KEYS = 20;

const fields = {
  id: true,
  name: true,
  prefix: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  replacedById: true,
} as const;

const earliest = (current: Date | null, proposed: Date) =>
  current && current < proposed ? current : proposed;

const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found.');
const active = () => ({
  revokedAt: null,
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

interface Dependencies {
  database: Database;
  secret: string;
  /** Times each key was last used, keyed by ID, as recorded by the gateways. */
  lastUsed: (ids: string[]) => Promise<(string | null)[]>;
  onChange: () => Promise<void>;
}

export function keyService({ database, secret, lastUsed, onChange }: Dependencies) {
  async function assertOwns(ownerId: string, projectId: string): Promise<void> {
    if ((await database.project.count({ where: { id: projectId, ownerId } })) === 0) {
      throw notFound();
    }
  }

  /** The only moment the raw key exists: it is returned once and never stored. */
  async function issue(
    client: Pick<Database, 'apiKey'>,
    projectId: string,
    name: string,
    lineageId: string | null = null,
  ) {
    const { key, prefix } = generateApiKey();
    const record = await client.apiKey.create({
      data: { projectId, name, prefix, lineageId, keyHash: hashApiKey(key, secret) },
      select: fields,
    });
    return { key, record };
  }

  const countActive = (projectId: string) =>
    database.apiKey.count({ where: { projectId, ...active() } });

  const owned = (ownerId: string, projectId: string, id: string) => ({
    id,
    projectId,
    project: { ownerId },
  });

  return {
    async list(ownerId: string, projectId: string) {
      await assertOwns(ownerId, projectId);
      const keys = await database.apiKey.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        select: fields,
        take: 100,
      });
      const used = keys.length ? await lastUsed(keys.map((k) => k.id)) : [];
      return keys.map((key, i) => ({
        ...key,
        lastUsedAt: used[i] ? new Date(Number(used[i])) : null,
      }));
    },

    async create(ownerId: string, projectId: string, name: string) {
      await assertOwns(ownerId, projectId);
      if ((await countActive(projectId)) >= MAX_ACTIVE_KEYS) {
        throw new AppError(409, 'LIMIT_REACHED', 'Revoke a key before creating another.');
      }
      return issue(database, projectId, name);
    },

    /** A new key now; the old one keeps working for the grace period. */
    async rotate(ownerId: string, projectId: string, id: string, graceHours: number) {
      const old = await database.apiKey.findFirst({
        where: { ...owned(ownerId, projectId, id), ...active() },
        select: { name: true, replacedById: true, lineageId: true, expiresAt: true },
      });
      if (!old) throw notFound();
      // A replacement that was revoked (perhaps never copied) may be replaced again.
      if (old.replacedById) {
        const usable = await database.apiKey.count({
          where: { id: old.replacedById, revokedAt: null },
        });
        if (usable > 0) throw new AppError(409, 'ALREADY_ROTATED', 'Rotate the newer key instead.');
      }
      const superseded = [id, ...(old.replacedById ? [old.replacedById] : [])];
      // Room for keys still in their grace period, but not without bound.
      if ((await countActive(projectId)) >= MAX_ACTIVE_KEYS * 2) {
        throw new AppError(409, 'LIMIT_REACHED', 'Revoke old keys before rotating again.');
      }

      // All or nothing: a half-done rotation would leave a key with the wrong limits.
      const issued = await database.$transaction(async (tx) => {
        // Same lineage, so rotating never hands out a fresh allowance.
        const next = await issue(tx, projectId, old.name, old.lineageId ?? id);
        const successor = next.record.id;
        await tx.apiKey.update({
          where: { id },
          data: {
            // Rotating again must never extend an old key's life.
            expiresAt: earliest(old.expiresAt, new Date(Date.now() + graceHours * 3_600_000)),
            replacedById: successor,
          },
        });
        // Older keys still in grace follow along, as do policies aimed at this one.
        await tx.apiKey.updateMany({
          where: { replacedById: { in: superseded } },
          data: { replacedById: successor },
        });
        await tx.policy.updateMany({
          where: { keyId: { in: superseded } },
          data: { keyId: successor },
        });
        return next;
      });
      await onChange();
      return issued;
    },

    async revoke(ownerId: string, projectId: string, id: string) {
      const { count } = await database.apiKey.updateMany({
        where: owned(ownerId, projectId, id),
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw notFound();
      await onChange();
    },
  };
}
