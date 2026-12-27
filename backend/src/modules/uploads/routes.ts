import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { validateBody } from '../../middleware/validate.js';
import { Errors } from '../../utils/errors.js';
import {
  getUploadSignatureController,
  serveDevImageController,
  uploadLocalImageController,
} from './controller.js';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from './service.js';

const signatureBodySchema = z.object({
  folder: z.enum(['products', 'categories', 'banners']).optional().default('products'),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(Errors.badRequest('INVALID_FILE_TYPE', 'Faqat JPG, PNG yoki WebP rasmlar qabul qilinadi'));
      return;
    }
    cb(null, true);
  },
});

export const adminUploadsRouter = Router();
adminUploadsRouter.post(
  '/signature',
  validateBody(signatureBodySchema),
  getUploadSignatureController,
);
adminUploadsRouter.post('/local', upload.single('file'), uploadLocalImageController);

export const publicDevUploadsRouter = Router();
publicDevUploadsRouter.get('/dev/:filename', serveDevImageController);
