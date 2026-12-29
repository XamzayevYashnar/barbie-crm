import type {
  ApiSuccessResponse,
  BankTransferDetailsDto,
  CancelOrderInput,
  CartDto,
  CartMergeResultDto,
  CreatedReviewDto,
  CreateOrderInput,
  CreateReviewInput,
  OrderDetailDto,
  OrderListItemDto,
  OrderQuoteDto,
  OrderQuoteInput,
  ReceiptSignatureResponse,
  ReceiptViewResponse,
  WishlistItemDto,
} from '@bella/shared';
import axios from 'axios';
import { api } from './api';
import { validateImageFile } from './upload';

// --- Cart ---
export async function fetchCart(): Promise<CartDto> {
  const res = await api.get<ApiSuccessResponse<CartDto>>('/cart');
  return res.data.data;
}

export async function addCartItemApi(variantId: string, quantity: number): Promise<CartDto> {
  const res = await api.post<ApiSuccessResponse<CartDto>>('/cart/items', { variantId, quantity });
  return res.data.data;
}

export async function updateCartItemApi(itemId: string, quantity: number): Promise<CartDto> {
  const res = await api.patch<ApiSuccessResponse<CartDto>>(`/cart/items/${itemId}`, { quantity });
  return res.data.data;
}

export async function removeCartItemApi(itemId: string): Promise<CartDto> {
  const res = await api.delete<ApiSuccessResponse<CartDto>>(`/cart/items/${itemId}`);
  return res.data.data;
}

export async function mergeCartApi(
  items: Array<{ variantId: string; quantity: number }>,
): Promise<CartMergeResultDto> {
  const res = await api.post<ApiSuccessResponse<CartMergeResultDto>>('/cart/merge', { items });
  return res.data.data;
}

// --- Wishlist ---
export async function fetchWishlist(): Promise<WishlistItemDto[]> {
  const res = await api.get<ApiSuccessResponse<WishlistItemDto[]>>('/wishlist');
  return res.data.data;
}

export async function addWishlistApi(productId: string): Promise<WishlistItemDto[]> {
  const res = await api.post<ApiSuccessResponse<WishlistItemDto[]>>(`/wishlist/${productId}`, {});
  return res.data.data;
}

export async function removeWishlistApi(productId: string): Promise<WishlistItemDto[]> {
  const res = await api.delete<ApiSuccessResponse<WishlistItemDto[]>>(`/wishlist/${productId}`);
  return res.data.data;
}

// --- Orders ---
export async function quoteOrderApi(input: OrderQuoteInput): Promise<OrderQuoteDto> {
  const res = await api.post<ApiSuccessResponse<OrderQuoteDto>>('/orders/quote', input);
  return res.data.data;
}

export async function fetchPaymentDetails(): Promise<{
  bankTransferDetails: BankTransferDetailsDto | null;
}> {
  const res = await api.get<
    ApiSuccessResponse<{ bankTransferDetails: BankTransferDetailsDto | null }>
  >('/orders/payment-details');
  return res.data.data;
}

export async function createOrderApi(
  input: CreateOrderInput,
  idempotencyKey: string,
): Promise<OrderDetailDto> {
  const res = await api.post<ApiSuccessResponse<OrderDetailDto>>('/orders', input, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return res.data.data;
}

export async function fetchOrders(
  page = 1,
  limit = 10,
): Promise<ApiSuccessResponse<OrderListItemDto[]>> {
  const res = await api.get<ApiSuccessResponse<OrderListItemDto[]>>('/orders', {
    params: { page, limit },
  });
  return res.data;
}

export async function fetchOrderById(id: string): Promise<OrderDetailDto> {
  const res = await api.get<ApiSuccessResponse<OrderDetailDto>>(`/orders/${id}`);
  return res.data.data;
}

export async function cancelOrderApi(id: string, input: CancelOrderInput): Promise<OrderDetailDto> {
  const res = await api.post<ApiSuccessResponse<OrderDetailDto>>(`/orders/${id}/cancel`, input);
  return res.data.data;
}

export async function uploadReceiptFile(
  orderId: string,
  file: File,
  note?: string,
): Promise<OrderDetailDto> {
  validateImageFile(file);

  const sigRes = await api.post<ApiSuccessResponse<ReceiptSignatureResponse>>(
    `/orders/${orderId}/receipt-signature`,
    {},
  );
  const sig = sigRes.data.data;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sig.apiKey);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('folder', sig.folder);
  formData.append('allowed_formats', sig.allowedFormats);
  formData.append('type', sig.type);
  formData.append('signature', sig.signature);

  const uploadRes = await axios.post<{ secure_url: string; public_id: string }>(
    sig.uploadUrl,
    formData,
  );

  const attachRes = await api.post<ApiSuccessResponse<OrderDetailDto>>(
    `/orders/${orderId}/receipt`,
    {
      url: uploadRes.data.secure_url,
      publicId: uploadRes.data.public_id,
      note: note?.trim() || undefined,
    },
  );
  return attachRes.data.data;
}

export async function fetchOrderReceipt(orderId: string): Promise<ReceiptViewResponse> {
  const res = await api.get<ApiSuccessResponse<ReceiptViewResponse>>(`/orders/${orderId}/receipt`);
  return res.data.data;
}

// --- Reviews ---
export async function createProductReviewApi(
  productId: string,
  input: CreateReviewInput,
): Promise<CreatedReviewDto> {
  const res = await api.post<ApiSuccessResponse<CreatedReviewDto>>(
    `/products/${productId}/reviews`,
    input,
  );
  return res.data.data;
}
