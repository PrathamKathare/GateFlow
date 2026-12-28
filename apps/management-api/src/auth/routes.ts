import type { Database } from '@gateflow/db';
import cookieParser from 'cookie-parser';
import { Router, type Response } from 'express';
import type { Redis } from 'ioredis';
import { csrfProtection } from '../http/csrf.js';
import { rateLimit } from '../http/rate-limit.js';
import { parseInput } from '../http/validate.js';
import { currentUser, readToken, requireAuth, type CookieSettings } from './middleware.js';
import { loginSchema, signupSchema } from './schemas.js';
import { login, signup } from './service.js';
import { createSession, deleteSession, SESSION_TTL_MS } from './sessions.js';

export interface AuthDependencies {
  database: Database;
  redis: Redis;
  cookie: CookieSettings;
  webOrigin: string;
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

export function authRouter({ database, redis, cookie, webOrigin }: AuthDependencies): Router {
  const router = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: cookie.secure,
    path: '/',
  } as const;

  // Per address: slows one machine trying many accounts.
  const perAddress = rateLimit({
    redis,
    prefix: 'auth:ip',
    limit: 30,
    windowMs: FIFTEEN_MINUTES,
    key: (req) => req.ip ?? 'unknown',
  });
  // Per address and email: slows guessing one password, without letting a
  // stranger lock the real owner out from elsewhere.
  const perAccount = rateLimit({
    redis,
    prefix: 'auth:account',
    limit: 5,
    windowMs: FIFTEEN_MINUTES,
    key: (req) => {
      const body = req.body as { email?: unknown } | undefined;
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      return `${req.ip ?? 'unknown'}:${email.slice(0, 254)}`;
    },
  });

  router.use((_req, res, next) => {
    res.setHeader('cache-control', 'no-store');
    next();
  });
  router.use(csrfProtection(webOrigin), cookieParser());

  // A new token on every sign-in, so a planted cookie value is never adopted.
  async function startSession(res: Response, userId: string): Promise<void> {
    const token = await createSession(database, userId);
    res.cookie(cookie.name, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  }

  router.post('/signup', perAddress, async (req, res) => {
    const user = await signup(database, parseInput(signupSchema, req.body));
    await startSession(res, user.id);
    res.status(201).json({ user });
  });

  router.post('/login', perAddress, perAccount, async (req, res) => {
    const user = await login(database, parseInput(loginSchema, req.body));
    await startSession(res, user.id);
    res.json({ user });
  });

  router.post('/logout', async (req, res) => {
    const token = readToken(req, cookie);
    if (token) await deleteSession(database, token);
    res.clearCookie(cookie.name, cookieOptions);
    res.status(204).end();
  });

  router.get('/me', requireAuth(database, cookie), (_req, res) => {
    res.json({ user: currentUser(res) });
  });

  return router;
}
