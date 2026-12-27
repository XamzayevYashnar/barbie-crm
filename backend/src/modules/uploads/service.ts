import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { UploadedImageResponse, UploadSignatureResponse } from '@bella/shared';
import { env } from '../../config/env.js';
import { Errors } from '../../utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEV_UPLOAD_DIR = path.resolve(__dirname, '../../../.dev-uploads');

export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const SAFE_DEV_FILENAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
  );
}

/**
 * Verifies real magic bytes match a supported raster image format.
 */
export function detectImageMimeFromBuffer(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function createUploadSignature(folderSuffix = 'products'): UploadSignatureResponse {
  if (isCloudinaryConfigured()) {
    const timestamp = Math.floor(Date.now() / 1000);
    const cleanSuffix = folderSuffix.replace(/[^a-z0-9/_-]/gi, '').slice(0, 40) || 'products';
    const folder = `${env.CLOUDINARY_FOLDER}/${cleanSuffix}`;

    // Cloudinary signature: SHA-1 of alphabetically sorted params + API secret
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET!}`;
    const signature = crypto.createHash('sha1').update(paramsToSign, 'utf8').digest('hex');

    return {
      mode: 'cloudinary',
      uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME!}/image/upload`,
      cloudName: env.CLOUDINARY_CLOUD_NAME!,
      apiKey: env.CLOUDINARY_API_KEY!,
      timestamp,
      folder,
      signature,
    };
  }

  if (env.isProduction) {
    throw Errors.badRequest(
      'UPLOADS_NOT_CONFIGURED',
      'Cloudinary sozlamalari kiritilmagan',
    );
  }

  return {
    mode: 'local',
    uploadUrl: '/api/v1/admin/uploads/local',
  };
}

export async function saveDevImage(buffer: Buffer, claimedMime: string): Promise<UploadedImageResponse> {
  if (env.isProduction) {
    throw Errors.forbidden('DEV_UPLOAD_DISABLED', "Mahalliy yuklash faqat ishlab chiqish rejimida mavjud");
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(claimedMime)) {
    throw Errors.badRequest('INVALID_FILE_TYPE', 'Faqat JPG, PNG yoki WebP rasmlar qabul qilinadi');
  }

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw Errors.badRequest('INVALID_FILE_SIZE', "Rasm hajmi 5 MB dan oshmasligi kerak");
  }

  const detectedMime = detectImageMimeFromBuffer(buffer);
  if (!detectedMime || detectedMime !== claimedMime) {
    throw Errors.badRequest('INVALID_IMAGE_CONTENT', "Fayl tarkibi haqiqiy rasm formatiga mos emas");
  }

  const ext = MIME_TO_EXT[detectedMime]!;
  const id = crypto.randomUUID();
  const filename = `${id}${ext}`;

  await fs.promises.mkdir(DEV_UPLOAD_DIR, { recursive: true });
  await fs.promises.writeFile(path.join(DEV_UPLOAD_DIR, filename), buffer);

  return {
    url: `/api/v1/uploads/dev/${filename}`,
    publicId: `dev/${filename}`,
  };
}

export function resolveDevImageFile(filename: string): { fullPath: string; mimeType: string } {
  if (env.isProduction) {
    throw Errors.notFound();
  }
  if (!SAFE_DEV_FILENAME.test(filename)) {
    throw Errors.badRequest('INVALID_FILENAME', "Fayl nomi noto'g'ri");
  }
  const fullPath = path.resolve(DEV_UPLOAD_DIR, filename);
  if (!fullPath.startsWith(DEV_UPLOAD_DIR + path.sep) || !fs.existsSync(fullPath)) {
    throw Errors.notFound('FILE_NOT_FOUND', 'Rasm topilmadi');
  }
  const ext = path.extname(filename).toLowerCase();
  return {
    fullPath,
    mimeType: EXT_TO_MIME[ext] ?? 'application/octet-stream',
  };
}
