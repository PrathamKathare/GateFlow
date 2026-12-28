import { AppError } from '@gateflow/shared';
import type { RequestHandler } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Blocks cross-site writes made with the user's cookie. Browsers attach Origin to
 * such requests and scripts cannot forge it. Requiring JSON also stops plain
 * HTML forms. Non-browser clients send no Origin and hold no victim's cookie.
 */
export function csrfProtection(allowedOrigin: string): RequestHandler {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }
    const origin = req.get('origin');
    if (origin !== undefined && origin !== allowedOrigin) {
      throw new AppError(403, 'BAD_ORIGIN', 'Cross-site request refused.');
    }
    // A bodiless POST (logout) declares no type. An HTML form always declares one.
    if (req.get('content-type') !== undefined && req.is('application/json') === false) {
      throw new AppError(415, 'JSON_REQUIRED', 'Send the body as application/json.');
    }
    next();
  };
}
