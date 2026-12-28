import type { UserRole } from '@bella/shared';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/db.js';
import { Errors } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isBlocked: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(Errors.unauthorized('MISSING_TOKEN', 'Avtorizatsiya tokeni topilmadi'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(Errors.unauthorized('MISSING_TOKEN', 'Avtorizatsiya tokeni topilmadi'));
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    next(Errors.unauthorized('INVALID_TOKEN', 'Token yaroqsiz yoki muddati tugagan'));
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, fullName: true, role: true, isBlocked: true },
  });

  if (!user) {
    next(Errors.unauthorized('USER_NOT_FOUND', 'Foydalanuvchi topilmadi'));
    return;
  }

  if (user.isBlocked) {
    next(Errors.forbidden('USER_BLOCKED', 'Hisobingiz bloklangan'));
    return;
  }

  req.user = user;
  next();
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, role: true, isBlocked: true },
    });
    if (user && !user.isBlocked) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired token for optional auth routes
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(Errors.unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(Errors.forbidden('FORBIDDEN', "Bu bo'limga kirish uchun ruxsat yo'q"));
      return;
    }
    next();
  };
}
