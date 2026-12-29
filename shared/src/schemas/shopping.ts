import { z } from 'zod';
import {
  PAYMENT_METHODS,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '../constants.js';
import type { ProductCardDto } from '../types/index.js';
import { paginationQuerySchema, phoneSchema, uuidSchema } from './common.js';

export const MAX_CART_ITEM_QUANTITY = 50;

// --- Cart ---
export const addCartItemSchema = z.object({
  variantId: uuidSchema,
  quantity: z.coerce.number().int().min(1, 'Kamida 1 dona tanlang').max(MAX_CART_ITEM_QUANTITY),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1, 'Kamida 1 dona tanlang').max(MAX_CART_ITEM_QUANTITY),
});

export const mergeCartSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: uuidSchema,
        quantity: z.coerce.number().int().min(1).max(MAX_CART_ITEM_QUANTITY),
      }),
    )
    .max(100),
});

// --- Orders & Quote ---
export const orderItemInputSchema = z.object({
  variantId: uuidSchema,
  quantity: z.coerce.number().int().min(1, 'Kamida 1 dona tanlang').max(MAX_CART_ITEM_QUANTITY),
});

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(50, 'Kupon kodi juda uzun')
  .transform((v) => (v === '' ? undefined : v))
  .optional();

export const orderQuoteSchema = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1, "Buyurtma uchun kamida 1 ta mahsulot bo'lishi kerak")
    .max(100),
  couponCode: couponCodeSchema,
});

export const createOrderSchema = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1, "Buyurtma uchun kamida 1 ta mahsulot bo'lishi kerak")
    .max(100),
  couponCode: couponCodeSchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
  recipientName: z
    .string()
    .trim()
    .min(2, "Qabul qiluvchi ismini kiriting")
    .max(120, 'Ism juda uzun'),
  recipientPhone: phoneSchema,
  region: z.string().trim().min(2, 'Viloyatni tanlang').max(100),
  city: z.string().trim().min(2, 'Tuman yoki shaharni kiriting').max(100),
  street: z.string().trim().min(3, "Ko'cha va uy manzilini kiriting").max(255),
  customerNote: z
    .string()
    .trim()
    .max(1000, 'Izoh juda uzun')
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  // Used strictly for quote-to-order drift detection, NEVER for pricing.
  expectedTotal: z.number().int().min(0).max(10_000_000_000).optional(),
  clearCart: z.boolean().default(true),
});

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
});

export const uploadReceiptSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((v) => v.startsWith('https://'), {
      message: "Chek havolasi noto'g'ri",
    }),
  publicId: z.string().trim().min(1).max(255),
  note: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
});

export const ordersListQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

// --- Reviews ---
export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Kamida 1 yulduz').max(5, "Ko'pi bilan 5 yulduz"),
  comment: z
    .string()
    .trim()
    .min(5, "Fikr kamida 5 ta belgidan iborat bo'lishi kerak")
    .max(2000, 'Fikr juda uzun'),
});

// --- DTOs ---
export interface CartItemDto {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  imageUrl: string | null;
  size: string;
  color: string;
  colorHex: string | null;
  sku: string;
  quantity: number;
  regularPrice: number;
  discountPrice: number | null;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  isAvailable: boolean;
  stockIssue: 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | 'UNAVAILABLE' | null;
}

export interface CartDto {
  items: CartItemDto[];
  totalQuantity: number;
  subtotal: number;
  hasIssues: boolean;
}

export interface CartMergeResultDto {
  cart: CartDto;
  mergedCount: number;
  adjusted: Array<{ variantId: string; requested: number; applied: number }>;
  skipped: Array<{ variantId: string; reason: 'NOT_FOUND' | 'UNAVAILABLE' | 'OUT_OF_STOCK' }>;
}

export interface WishlistItemDto {
  id: string;
  productId: string;
  addedAt: string;
  product: ProductCardDto;
}

export interface AppliedCouponDto {
  code: string;
  discountPercent: number;
  discountAmount: number;
}

export interface OrderQuoteItemDto {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl: string | null;
  size: string;
  color: string;
  sku: string;
  quantity: number;
  regularPrice: number;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  stockIssue: 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | 'UNAVAILABLE' | null;
}

export interface OrderQuoteDto {
  items: OrderQuoteItemDto[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  total: number;
  coupon: AppliedCouponDto | null;
  couponError: { code: string; message: string } | null;
  hasStockIssues: boolean;
}

export interface BankTransferDetailsDto {
  bankName: string;
  cardNumber: string;
  holderName: string;
  note?: string;
}

export interface OrderItemDto {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  size: string;
  color: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryDto {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface OrderListItemDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  total: number;
  itemsCount: number;
  previewImageUrl: string | null;
  createdAt: string;
}

export interface OrderDetailDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  total: number;
  couponCode: string | null;
  recipientName: string;
  recipientPhone: string;
  region: string;
  city: string;
  street: string;
  customerNote: string | null;
  hasReceipt: boolean;
  receiptNote: string | null;
  receiptRejectionReason: string | null;
  canCancel: boolean;
  canUploadReceipt: boolean;
  bankTransferDetails: BankTransferDetailsDto | null;
  items: OrderItemDto[];
  statusHistory: OrderStatusHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptSignatureResponse {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  type: 'authenticated';
  signature: string;
}

export interface ReceiptViewResponse {
  url: string;
  publicId: string;
}

export interface CreatedReviewDto {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type MergeCartInput = z.infer<typeof mergeCartSchema>;
export type OrderQuoteInput = z.infer<typeof orderQuoteSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type UploadReceiptInput = z.infer<typeof uploadReceiptSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
