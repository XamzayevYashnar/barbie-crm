import crypto from 'node:crypto';
import type {
  AuthSessionResponse,
  AuthUser,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import {
  generateSecureToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../../utils/crypto.js';
import { buildPasswordResetEmail, sendEmail } from '../../utils/email.js';
import { Errors } from '../../utils/errors.js';
import { signAccessToken } from '../../utils/jwt.js';

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface IssuedSession extends AuthSessionResponse {
  refreshToken: string;
  refreshExpiresAt: Date;
  csrfToken: string;
}

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

// Dummy hash so login takes consistent time even when email doesn't exist
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKxGhu6cY9K4w3Y5dU0c9U9E2m6C4aL9F6d0G';

function toAuthUser(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isBlocked: boolean;
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    isBlocked: user.isBlocked,
    createdAt: user.createdAt.toISOString(),
  };
}

function getRefreshExpiry(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
}

async function issueSession(
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
    role: 'CUSTOMER' | 'ADMIN';
    isBlocked: boolean;
    createdAt: Date;
  },
  meta: SessionMeta,
  familyId?: string,
): Promise<IssuedSession> {
  const rawRefreshToken = generateSecureToken(48);
  const tokenHash = sha256Hex(rawRefreshToken);
  const refreshExpiresAt = getRefreshExpiry();
  const resolvedFamilyId = familyId ?? crypto.randomUUID();

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      familyId: resolvedFamilyId,
      expiresAt: refreshExpiresAt,
      userAgent: meta.userAgent?.slice(0, 500),
      ipAddress: meta.ipAddress?.slice(0, 64),
    },
  });

  const accessToken = signAccessToken(user.id, user.role);
  const csrfToken = generateSecureToken(24);

  return {
    accessToken,
    user: toAuthUser(user),
    refreshToken: rawRefreshToken,
    refreshExpiresAt,
    csrfToken,
  };
}

export async function registerUser(
  input: RegisterInput,
  meta: SessionMeta,
): Promise<IssuedSession> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw Errors.conflict('EMAIL_EXISTS', "Bu email bilan akkaunt allaqachon ro'yxatdan o'tgan");
  }

  const passwordHash = await hashPassword(input.password);

  // Registration can NEVER create an admin. Role is always forced to CUSTOMER.
  const user = await prisma.user.create({
    data: {
      email: input.email,
      fullName: input.fullName,
      phone: input.phone ?? null,
      passwordHash,
      role: 'CUSTOMER',
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isBlocked: true,
      createdAt: true,
    },
  });

  return issueSession(user, meta);
}

export async function loginUser(input: LoginInput, meta: SessionMeta): Promise<IssuedSession> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isBlocked: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  const passwordValid = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!user || !passwordValid) {
    throw Errors.unauthorized('INVALID_CREDENTIALS', "Email yoki parol noto'g'ri");
  }

  if (user.isBlocked) {
    throw Errors.forbidden('USER_BLOCKED', 'Hisobingiz bloklangan. Administratorga murojaat qiling');
  }

  return issueSession(user, meta);
}

export async function refreshSession(
  rawRefreshToken: string | undefined,
  meta: SessionMeta,
): Promise<IssuedSession> {
  if (!rawRefreshToken) {
    throw Errors.unauthorized('MISSING_REFRESH_TOKEN', 'Sessiya topilmadi');
  }

  const tokenHash = sha256Hex(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          isBlocked: true,
          createdAt: true,
        },
      },
    },
  });

  if (!existing) {
    throw Errors.unauthorized('INVALID_REFRESH_TOKEN', 'Sessiya yaroqsiz');
  }

  // Reuse detection: if an already-revoked token is replayed, revoke the entire family
  if (existing.revokedAt !== null) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    logger.warn({ familyId: existing.familyId }, 'Refresh token reuse detected; family revoked');
    throw Errors.unauthorized('REFRESH_TOKEN_REUSED', 'Sessiya xavfsizlik sababli tugatildi');
  }

  if (existing.expiresAt <= new Date()) {
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    throw Errors.unauthorized('REFRESH_TOKEN_EXPIRED', 'Sessiya muddati tugagan');
  }

  if (existing.user.isBlocked) {
    await prisma.refreshToken.updateMany({
      where: { userId: existing.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw Errors.forbidden('USER_BLOCKED', 'Hisobingiz bloklangan');
  }

  // Rotate token atomically inside a transaction
  const newRawRefreshToken = generateSecureToken(48);
  const newTokenHash = sha256Hex(newRawRefreshToken);
  const refreshExpiresAt = getRefreshExpiry();

  await prisma.$transaction(async (tx) => {
    const newRecord = await tx.refreshToken.create({
      data: {
        userId: existing.user.id,
        tokenHash: newTokenHash,
        familyId: existing.familyId,
        expiresAt: refreshExpiresAt,
        userAgent: meta.userAgent?.slice(0, 500),
        ipAddress: meta.ipAddress?.slice(0, 64),
      },
      select: { id: true },
    });

    const updated = await tx.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedById: newRecord.id },
    });

    if (updated.count === 0) {
      throw Errors.unauthorized('REFRESH_TOKEN_REUSED', 'Sessiya allaqachon yangilangan');
    }
  });

  const accessToken = signAccessToken(existing.user.id, existing.user.role);
  const csrfToken = generateSecureToken(24);

  return {
    accessToken,
    user: toAuthUser(existing.user),
    refreshToken: newRawRefreshToken,
    refreshExpiresAt,
    csrfToken,
  };
}

export async function logoutUser(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = sha256Hex(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, fullName: true, isBlocked: true },
  });

  // Never reveal whether an email exists or is blocked
  if (!user || user.isBlocked) {
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const primaryOrigin = env.CLIENT_ORIGINS[0] ?? 'http://localhost:5173';
  const resetUrl = `${primaryOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const emailContent = buildPasswordResetEmail(resetUrl, user.fullName);

  try {
    await sendEmail({
      to: user.email,
      ...emailContent,
    });
  } catch (err) {
    logger.error({ err: err instanceof Error ? err.message : String(err) }, 'Reset email send failed');
  }
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const tokenHash = sha256Hex(input.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
    throw Errors.badRequest(
      'INVALID_RESET_TOKEN',
      'Parolni tiklash havolasi yaroqsiz yoki muddati tugagan',
    );
  }

  const passwordHash = await hashPassword(input.password);

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });

    if (consumed.count === 0) {
      throw Errors.badRequest(
        'INVALID_RESET_TOKEN',
        'Parolni tiklash havolasi yaroqsiz yoki muddati tugagan',
      );
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });

    // Revoke all refresh tokens so old sessions cannot continue
    await tx.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}
