import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { createUploadSignature } from './service.js';
import type { UploadSignatureBody } from './validation.js';

export function getUploadSignatureController(req: Request, res: Response): void {
  const { folder } = req.body as UploadSignatureBody;
  const result = createUploadSignature(folder);
  sendSuccess(res, result);
}
