import { Prisma } from '../generated/prisma/client.js';
import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: "Kiritilgan ma'lumotlarda xatolik bor",
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: 'UNIQUE_CONSTRAINT',
          message: "Bunday ma'lumot allaqachon mavjud",
        },
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: "So'ralgan ma'lumot topilmadi",
        },
      });
      return;
    }
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? "Rasm hajmi 5 MB dan oshmasligi kerak"
        : "Faylni yuklashda xatolik yuz berdi";
    res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message,
      },
    });
    return;
  }

  // Handle malformed JSON bodies from express.json()
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: "JSON formati noto'g'ri",
      },
    });
    return;
  }

  logger.error(
    {
      err: err instanceof Error ? { name: err.name, message: err.message, stack: env.isProduction ? undefined : err.stack } : String(err),
      method: req.method,
      path: req.path,
    },
    'Unhandled request error',
  );

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: "Serverda kutilmagan xatolik yuz berdi",
    },
  });
}
