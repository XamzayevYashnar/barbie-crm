import { Router } from 'express';
import { prisma } from '../../config/db.js';
import { sendSuccess } from '../../utils/response.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, {
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: "Ma'lumotlar bazasiga ulanish imkoni yo'q",
      },
    });
  }
});
