import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '@bella/shared';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { timingSafeEqualStr } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');
  return env.CLIENT_ORIGINS.includes(normalized);
}

/**
 * Protects cookie-authenticated endpoints (/auth/refresh, /auth/logout) against CSRF:
 * 1. Verifies Origin / Referer matches allowed CLIENT_URL origins when present.
 * 2. Requires X-CSRF-Token header matching the readable bs_csrf cookie (double-submit pattern).
 */
export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    next(Errors.forbidden('CSRF_ORIGIN_MISMATCH', "So'rov manbasi ruxsat etilmagan"));
    return;
  }

  if (!origin && req.headers.referer) {
    try {
      const refOrigin = new URL(req.headers.referer).origin;
      if (!isAllowedOrigin(refOrigin)) {
        next(Errors.forbidden('CSRF_ORIGIN_MISMATCH', "So'rov manbasi ruxsat etilmagan"));
        return;
      }
    } catch {
      next(Errors.forbidden('CSRF_ORIGIN_MISMATCH', "So'rov manbasi noto'g'ri"));
      return;
    }
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 16 ||
    !timingSafeEqualStr(cookieToken, headerToken)
  ) {
    next(Errors.forbidden('CSRF_TOKEN_INVALID', 'CSRF tekshiruvi muvaffaqiyatsiz'));
    return;
  }

  next();
}
