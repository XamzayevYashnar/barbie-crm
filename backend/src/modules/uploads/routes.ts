import { Router } from 'express';
import { validateBody } from '../../middleware/validate.js';
import { getUploadSignatureController } from './controller.js';
import { uploadSignatureBodySchema } from './validation.js';

export const adminUploadsRouter = Router();

adminUploadsRouter.post(
  '/signature',
  validateBody(uploadSignatureBodySchema),
  getUploadSignatureController,
);
