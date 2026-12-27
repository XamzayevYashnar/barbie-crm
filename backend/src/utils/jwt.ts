import type { UserRole } from '@bella/shared';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export function signAccessToken(userId: string, role: UserRole): string {
  const payload: AccessTokenPayload = { sub: userId, role, type: 'access' };
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    algorithm: 'HS256',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
  });
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    decoded.type !== 'access' ||
    typeof decoded.sub !== 'string' ||
    (decoded.role !== 'CUSTOMER' && decoded.role !== 'ADMIN')
  ) {
    throw new Error('Invalid token payload');
  }
  return decoded as AccessTokenPayload;
}
