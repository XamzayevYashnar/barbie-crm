import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '@bella/shared';
import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { sendSuccess } from '../../utils/response.js';
import {
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
  requestPasswordReset,
  resetPassword,
  type IssuedSession,
} from './service.js';

function getSessionMeta(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

function setAuthCookies(res: Response, session: IssuedSession): void {
  const maxAge = Math.max(0, session.refreshExpiresAt.getTime() - Date.now());
  const baseOpts = {
    secure: env.COOKIE_SECURE,
    sameSite: 'lax' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, {
    ...baseOpts,
    httpOnly: true,
    path: '/api/v1/auth',
    maxAge,
  });

  res.cookie(CSRF_COOKIE_NAME, session.csrfToken, {
    ...baseOpts,
    httpOnly: false,
    path: '/',
    maxAge,
  });
}

function clearAuthCookies(res: Response): void {
  const baseOpts = {
    secure: env.COOKIE_SECURE,
    sameSite: 'lax' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.clearCookie(REFRESH_COOKIE_NAME, { ...baseOpts, httpOnly: true, path: '/api/v1/auth' });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseOpts, httpOnly: false, path: '/' });
}

export async function registerController(req: Request, res: Response): Promise<void> {
  const session = await registerUser(req.body, getSessionMeta(req));
  setAuthCookies(res, session);
  sendSuccess(res, { accessToken: session.accessToken, user: session.user }, 201);
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const session = await loginUser(req.body, getSessionMeta(req));
  setAuthCookies(res, session);
  sendSuccess(res, { accessToken: session.accessToken, user: session.user });
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  try {
    const session = await refreshSession(rawToken, getSessionMeta(req));
    setAuthCookies(res, session);
    sendSuccess(res, { accessToken: session.accessToken, user: session.user });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  await logoutUser(rawToken);
  clearAuthCookies(res);
  sendSuccess(res, { loggedOut: true });
}

export async function forgotPasswordController(req: Request, res: Response): Promise<void> {
  await requestPasswordReset(req.body);
  // Always identical message — never reveal whether the email exists
  sendSuccess(res, {
    message:
      "Agar ushbu email ro'yxatdan o'tgan bo'lsa, parolni tiklash havolasi yuborildi",
  });
}

export async function resetPasswordController(req: Request, res: Response): Promise<void> {
  await resetPassword(req.body);
  clearAuthCookies(res);
  sendSuccess(res, {
    message: 'Parol muvaffaqiyatli yangilandi. Endi yangi parol bilan kirishingiz mumkin',
  });
}
