import type { Database } from '@gateflow/db';
import { AppError } from '@gateflow/shared';
import type { Request, RequestHandler, Response } from 'express';
import { findSessionUser, type SessionUser } from './sessions.js';

export interface CookieSettings {
  name: string;
  secure: boolean;
}

/** The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain. */
export const cookieSettings = (production: boolean): CookieSettings => ({
  name: production ? '__Host-gf_session' : 'gf_session',
  secure: production,
});

export function readToken(req: Request, cookie: CookieSettings): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown>)[cookie.name];
  return typeof value === 'string' ? value : undefined;
}

/** Rejects anonymous requests. Protected routes read the user with currentUser(). */
export function requireAuth(database: Database, cookie: CookieSettings): RequestHandler {
  return async (req, res, next) => {
    const token = readToken(req, cookie);
    const user = token ? await findSessionUser(database, token) : undefined;
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    res.locals['user'] = user;
    next();
  };
}

export const currentUser = (res: Response): SessionUser => res.locals['user'] as SessionUser;
