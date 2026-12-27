import crypto from 'node:crypto';
import type { UploadSignatureResponse } from '@bella/shared';
import { env } from '../../config/env.js';
import { Errors } from '../../utils/errors.js';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
  );
}

/**
 * Generates a short-lived SHA-1 signature for direct signed uploads to Cloudinary.
 */
export function createUploadSignature(
  folderSuffix: 'products' | 'categories' | 'banners' = 'products',
): UploadSignatureResponse {
  if (!isCloudinaryConfigured()) {
    throw Errors.badRequest(
      'UPLOADS_NOT_CONFIGURED',
      'Cloudinary sozlamalari kiritilmagan',
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cleanSuffix = folderSuffix.replace(/[^a-z0-9/_-]/gi, '').slice(0, 40) || 'products';
  const folder = `${env.CLOUDINARY_FOLDER}/${cleanSuffix}`;
  const allowedFormats = 'jpg,jpeg,png,webp';

  // Cloudinary signature: SHA-1 of alphabetically sorted params + API secret
  const paramsToSign = `allowed_formats=${allowedFormats}&folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET!}`;
  const signature = crypto.createHash('sha1').update(paramsToSign, 'utf8').digest('hex');

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME!}/image/upload`,
    cloudName: env.CLOUDINARY_CLOUD_NAME!,
    apiKey: env.CLOUDINARY_API_KEY!,
    timestamp,
    folder,
    allowedFormats,
    signature,
  };
}
