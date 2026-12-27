import type { ApiSuccessResponse, UploadedImageResponse, UploadSignatureResponse } from '@bella/shared';
import axios from 'axios';
import { api } from './api';

export async function uploadImageFile(
  file: File,
  folder: 'products' | 'categories' | 'banners' = 'products',
): Promise<UploadedImageResponse> {
  const sigRes = await api.post<ApiSuccessResponse<UploadSignatureResponse>>(
    '/admin/uploads/signature',
    { folder },
  );
  const sig = sigRes.data.data;

  if (sig.mode === 'cloudinary') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', sig.apiKey ?? '');
    formData.append('timestamp', String(sig.timestamp ?? ''));
    formData.append('folder', sig.folder ?? '');
    formData.append('signature', sig.signature ?? '');

    const res = await axios.post<{ secure_url: string; public_id: string }>(
      sig.uploadUrl,
      formData,
    );
    return {
      url: res.data.secure_url,
      publicId: res.data.public_id,
    };
  }

  // Dev/local fallback
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post<ApiSuccessResponse<UploadedImageResponse>>(
    '/admin/uploads/local',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  return res.data.data;
}
