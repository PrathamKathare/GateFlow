import { AppError } from '@gateflow/shared';
import { hashApiKey, looksLikeApiKey } from '@gateflow/shared/api-key';
import type { Cache } from './config-cache.js';

export interface KeyRecord {
  id: string;
  projectId: string;
  expiresAt: Date | null;
  revokedAt: Date | null;
  replacedById: string | null;
  lineageId: string | null;
}

export interface Caller {
  /** The key that policies are aimed at. */
  policyKeyId: string;
  /** What requests are counted under; unchanged by rotation. */
  counterId: string;
}

interface Options {
  secret: string;
  /** Looked up by hash: the raw key is never used as a cache or database key. */
  keys: Cache<KeyRecord>;
  onUse?: (keyId: string) => void;
}

export function createAuthenticator({ secret, keys, onUse }: Options) {
  return async (header: string | string[] | undefined, projectId: string): Promise<Caller> => {
    if (header === undefined) {
      throw new AppError(401, 'MISSING_API_KEY', 'Send your API key in the x-api-key header.');
    }
    const record =
      typeof header === 'string' && looksLikeApiKey(header)
        ? await keys.get(hashApiKey(header, secret)).catch(() => {
            throw new AppError(503, 'GATEWAY_UNAVAILABLE', 'Please try again shortly.');
          })
        : null;

    // One answer for every failure, so a caller learns nothing about which keys exist.
    const valid =
      record &&
      record.projectId === projectId &&
      !record.revokedAt &&
      (!record.expiresAt || record.expiresAt > new Date());
    if (!valid) throw new AppError(401, 'INVALID_API_KEY', 'The API key is not valid.');

    onUse?.(record.id);
    // A rotated key follows its successor's policies and shares one allowance with it.
    return {
      policyKeyId: record.replacedById ?? record.id,
      counterId: record.lineageId ?? record.id,
    };
  };
}

export type Authenticate = ReturnType<typeof createAuthenticator>;
