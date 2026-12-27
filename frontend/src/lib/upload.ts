import type { ApiSuccessResponse, UploadedImageResponse, UploadSignatureResponse } from '@bella/shared';
import axios from 'axios';
import { api } from './api';

export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateImageFile(file: File): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Faqat JPG, PNG yoki WebP rasmlar qabul qilinadi');
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error("Rasm hajmi 5 MB dan oshmasligi kerak");
  }
}

export async function uploadImageFile(
  file: File,
  folder: 'products' | 'categories' | 'banners' = 'products',
): Promise<UploadedImageResponse> {
  validateImageFile(file);

  const sigRes = await api.post<ApiSuccessResponse<UploadSignatureResponse>>(
    '/admin/uploads/signature',
    { folder },
  );
  const sig = sigRes.data.data;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sig.apiKey);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('folder', sig.folder);
  formData.append('allowed_formats', sig.allowedFormats);
  formData.append('signature', sig.signature);

  const res = await axios.post<{ secure_url: string; public_id: string }>(
    sig.uploadUrl,
    formData,
  );
  return {
    url: res.data.secure_url,
    publicId: res.data.public_id,
  };
}
