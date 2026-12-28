import { createHmac, randomBytes } from 'node:crypto';

const PREFIX = 'gf_';
const SHAPE = /^gf_[A-Za-z0-9_-]{43}$/;

export function generateApiKey(): { key: string; prefix: string } {
  const key = `${PREFIX}${randomBytes(32).toString('base64url')}`;
  return { key, prefix: key.slice(0, 10) };
}

/** Cheap rejection of nonsense before any hashing or lookup. */
export const looksLikeApiKey = (value: string): boolean => SHAPE.test(value);

/**
 * Keys carry 256 random bits, so a fast hash is safe and can be looked up by index.
 * The server secret means a stolen database alone cannot even test a leaked key.
 */
export const hashApiKey = (key: string, secret: string): string =>
  createHmac('sha256', secret).update(key).digest('hex');
