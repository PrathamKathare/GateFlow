import { createHash, randomBytes } from 'node:crypto';
import type { Database } from '@gateflow/db';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  email: string;
}

// A fast hash is enough here: the token is 256 random bits and cannot be guessed.
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Returns the raw token. Only its hash is stored. */
export async function createSession(database: Database, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await database.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  return token;
}

export async function findSessionUser(
  database: Database,
  token: string,
): Promise<SessionUser | undefined> {
  const session = await database.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { expiresAt: true, user: { select: { id: true, email: true } } },
  });
  if (!session || session.expiresAt <= new Date()) return undefined;
  return session.user;
}

export async function deleteSession(database: Database, token: string): Promise<void> {
  // deleteMany does not fail when the row is already gone, so logout can be repeated.
  await database.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}
