import type {
  ApiSuccessResponse,
  HomeProductsDto,
  PublicCategoryDto,
  PublicProductDetailDto,
  PublicProductsDataDto,
  PublicProductsQuery,
  PublicReviewsDataDto,
  PublicStoreSettingsDto,
} from '@bella/shared';
import { api } from './api';

export async function fetchPublicSettings(): Promise<PublicStoreSettingsDto> {
  const res = await api.get<ApiSuccessResponse<PublicStoreSettingsDto>>('/settings');
  return res.data.data;
}

export async function fetchPublicCategories(): Promise<PublicCategoryDto[]> {
  const res = await api.get<ApiSuccessResponse<PublicCategoryDto[]>>('/categories');
  return res.data.data;
}

export async function fetchHomeProducts(): Promise<HomeProductsDto> {
  const res = await api.get<ApiSuccessResponse<HomeProductsDto>>('/products/home');
  return res.data.data;
}

export async function fetchPublicProducts(
  params: Partial<Record<keyof PublicProductsQuery, string | number | boolean | undefined>>,
): Promise<ApiSuccessResponse<PublicProductsDataDto>> {
  const cleanParams: Record<string, string> = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) {
      cleanParams[key] = String(value);
    }
  });
  const res = await api.get<ApiSuccessResponse<PublicProductsDataDto>>('/products', {
    params: cleanParams,
  });
  return res.data;
}

export async function fetchPublicProductBySlug(slug: string): Promise<PublicProductDetailDto> {
  const res = await api.get<ApiSuccessResponse<PublicProductDetailDto>>(
    `/products/${encodeURIComponent(slug)}`,
  );
  return res.data.data;
}

export async function fetchPublicProductReviews(
  productId: string,
  page = 1,
  limit = 10,
): Promise<ApiSuccessResponse<PublicReviewsDataDto>> {
  const res = await api.get<ApiSuccessResponse<PublicReviewsDataDto>>(
    `/products/${productId}/reviews`,
    { params: { page, limit } },
  );
  return res.data;
}

export async function subscribeToNewsletter(
  email: string,
): Promise<{ subscribed: boolean; alreadySubscribed: boolean }> {
  const res = await api.post<
    ApiSuccessResponse<{ subscribed: boolean; alreadySubscribed: boolean }>
  >('/newsletter', { email });
  return res.data.data;
}
