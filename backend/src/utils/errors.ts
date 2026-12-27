import type { ApiErrorDetail } from '@bella/shared';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
    isOperational = true,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const Errors = {
  badRequest: (code: string, message: string, details?: ApiErrorDetail[]) =>
    new AppError(400, code, message, details),
  unauthorized: (code = 'UNAUTHORIZED', message = 'Avtorizatsiya talab qilinadi') =>
    new AppError(401, code, message),
  forbidden: (code = 'FORBIDDEN', message = "Bu amal uchun ruxsat yo'q") =>
    new AppError(403, code, message),
  notFound: (code = 'NOT_FOUND', message = 'Topilmadi') => new AppError(404, code, message),
  conflict: (code = 'CONFLICT', message = "Ma'lumotlar to'qnashuvi") =>
    new AppError(409, code, message),
  tooManyRequests: (message = "So'rovlar soni juda ko'p. Keyinroq urinib ko'ring") =>
    new AppError(429, 'RATE_LIMITED', message),
};
