import crypto from 'node:crypto';
import type { ReceiptSignatureResponse, ReceiptViewResponse } from '@bella/shared';
import { env } from '../../config/env.js';
import { isCloudinaryConfigured } from '../uploads/service.js';
import { Errors } from '../../utils/errors.js';

export function getReceiptFolder(orderId: string): string {
  return `${env.CLOUDINARY_FOLDER}/receipts/${orderId}`;
}

export function createReceiptUploadSignature(orderId: string): ReceiptSignatureResponse {
  if (!isCloudinaryConfigured()) {
    throw Errors.badRequest(
      'UPLOADS_NOT_CONFIGURED',
      'Cloudinary sozlamalari kiritilmagan',
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = getReceiptFolder(orderId);
  const allowedFormats = 'jpg,jpeg,png,webp';
  const type = 'authenticated';

  // Cloudinary SHA-1 signature over alphabetically sorted upload params + API secret
  const paramsToSign = `allowed_formats=${allowedFormats}&folder=${folder}&timestamp=${timestamp}&type=${type}${env.CLOUDINARY_API_SECRET!}`;
  const signature = crypto.createHash('sha1').update(paramsToSign, 'utf8').digest('hex');

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME!}/image/upload`,
    cloudName: env.CLOUDINARY_CLOUD_NAME!,
    apiKey: env.CLOUDINARY_API_KEY!,
    timestamp,
    folder,
    allowedFormats,
    type,
    signature,
  };
}

export function assertReceiptBelongsToOrder(
  orderId: string,
  url: string,
  publicId: string,
): { normalizedPublicId: string; normalizedUrl: string } {
  const cleanPublicId = publicId.trim();
  const expectedPrefix = `${getReceiptFolder(orderId)}/`;

  if (
    !cleanPublicId.startsWith(expectedPrefix) ||
    cleanPublicId.includes('..') ||
    cleanPublicId.includes('\\') ||
    cleanPublicId.includes('?') ||
    cleanPublicId.includes('#')
  ) {
    throw Errors.badRequest(
      'INVALID_RECEIPT_FILE',
      "Yuklangan chek fayli ushbu buyurtmaga tegishli emas",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw Errors.badRequest('INVALID_RECEIPT_URL', "Chek havolasi noto'g'ri");
  }

  if (parsed.protocol !== 'https:') {
    throw Errors.badRequest('INVALID_RECEIPT_URL', "Chek havolasi HTTPS bo'lishi kerak");
  }

  if (parsed.hostname !== 'res.cloudinary.com') {
    throw Errors.badRequest('INVALID_RECEIPT_URL', "Chek faqat Cloudinary orqali yuklanishi kerak");
  }

  if (env.CLOUDINARY_CLOUD_NAME && !parsed.pathname.startsWith(`/${env.CLOUDINARY_CLOUD_NAME}/`)) {
    throw Errors.badRequest(
      'INVALID_RECEIPT_FILE',
      "Chek havolasi do'kon saqlash omboriga mos kelmaydi",
    );
  }

  if (!parsed.pathname.includes(`/${cleanPublicId}`)) {
    throw Errors.badRequest(
      'INVALID_RECEIPT_FILE',
      "Chek havolasi fayl identifikatoriga mos kelmaydi",
    );
  }

  return { normalizedPublicId: cleanPublicId, normalizedUrl: parsed.toString() };
}

export function buildPrivateReceiptView(publicId: string, fallbackUrl: string): ReceiptViewResponse {
  if (!isCloudinaryConfigured()) {
    return { url: fallbackUrl, publicId };
  }

  // Signed Cloudinary authenticated delivery URL
  const toSign = `${publicId}${env.CLOUDINARY_API_SECRET!}`;
  const sig = crypto
    .createHash('sha1')
    .update(toSign, 'utf8')
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
    .slice(0, 8);

  const url = `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME!}/image/authenticated/s--${sig}--/${publicId}`;
  return { url, publicId };
}
