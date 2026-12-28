import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

function makeLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max: env.isTest ? max * 100 : max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    },
  });
}

export const generalLimiter = makeLimiter(
  15 * 60 * 1000,
  300,
  "So'rovlar soni juda ko'p. Biroz kutib qayta urinib ko'ring",
);

export const authLimiter = makeLimiter(
  15 * 60 * 1000,
  20,
  "Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring",
);

export const passwordResetLimiter = makeLimiter(
  15 * 60 * 1000,
  5,
  "Parolni tiklash so'rovlari juda ko'p. Keyinroq urinib ko'ring",
);

export const newsletterLimiter = makeLimiter(
  15 * 60 * 1000,
  10,
  "Obuna so'rovlari juda ko'p. Birozdan so'ng urinib ko'ring",
);
