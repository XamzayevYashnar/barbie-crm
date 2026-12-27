import type { Request, Response } from 'express';
import { Errors } from '../../utils/errors.js';
import { sendSuccess } from '../../utils/response.js';
import { createUploadSignature, resolveDevImageFile, saveDevImage } from './service.js';

export function getUploadSignatureController(req: Request, res: Response): void {
  const folder = typeof req.body?.folder === 'string' ? req.body.folder : 'products';
  const result = createUploadSignature(folder);
  sendSuccess(res, result);
}

export async function uploadLocalImageController(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    throw Errors.badRequest('MISSING_FILE', 'Rasm fayli tanlanmadi');
  }
  const uploaded = await saveDevImage(file.buffer, file.mimetype);
  sendSuccess(res, uploaded, 201);
}

export function serveDevImageController(req: Request, res: Response): void {
  const filename = String(req.params.filename ?? '');
  const { fullPath, mimeType } = resolveDevImageFile(filename);
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.sendFile(fullPath);
}
