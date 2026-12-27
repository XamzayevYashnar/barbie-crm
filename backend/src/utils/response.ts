import type { ApiMeta } from '@bella/shared';
import type { Response } from 'express';

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: ApiMeta,
): Response {
  const body = meta ? { data, meta } : { data };
  return res.status(statusCode).json(body);
}
