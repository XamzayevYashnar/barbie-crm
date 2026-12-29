import { z } from 'zod';
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  REVIEW_STATUSES,
  STOCK_MOVEMENT_TYPES,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type ReviewStatus,
  type StockMovementType,
} from '../constants.js';
import type { HeroBannerDto } from '../types/index.js';
import { paginationQuerySchema, uuidSchema } from './common.js';
import type { BankTransferDetailsDto, OrderItemDto, OrderStatusHistoryDto } from './shopping.js';

// --- Admin Orders ---
export const adminOrdersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

export const adminUpdateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
});

export const adminUpdatePaymentStatusSchema = z.object({
  paymentStatus: z.enum(PAYMENT_STATUSES),
  note: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
});

export interface AdminOrderListItemDto {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  recipientPhone: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  total: number;
  itemsCount: number;
  hasReceipt: boolean;
  createdAt: string;
}

export interface AdminOrderStatusHistoryDto extends OrderStatusHistoryDto {
  authorName: string | null;
}

export interface AdminOrderDetailDto {
  id: string;
  orderNumber: string;
  customer: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    isBlocked: boolean;
  };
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
  stockRestored: boolean;
  bankTransferDetails: BankTransferDetailsDto | null;
  items: OrderItemDto[];
  statusHistory: AdminOrderStatusHistoryDto[];
  createdAt: string;
  updatedAt: string;
}

// --- Admin Customers ---
export const adminCustomersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  isBlocked: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const adminBlockCustomerSchema = z.object({
  isBlocked: z.boolean(),
});

export interface AdminCustomerListItemDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isBlocked: boolean;
  blockedAt: string | null;
  ordersCount: number;
  totalSpent: number;
  createdAt: string;
}

export interface AdminCustomerDetailDto extends AdminCustomerListItemDto {
  addresses: Array<{
    id: string;
    label: string | null;
    recipientName: string;
    phone: string;
    region: string;
    city: string;
    street: string;
    isDefault: boolean;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    total: number;
    itemsCount: number;
    createdAt: string;
  }>;
}

// --- Admin Inventory ---
export const adminInventoryQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  filter: z.enum(['all', 'low', 'out']).default('all'),
});

export const adminAdjustStockSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('delta'),
    delta: z.coerce
      .number()
      .int()
      .refine((v) => v !== 0, { message: "O'zgarish qiymati 0 bo'lishi mumkin emas" })
      .refine((v) => v >= -100000 && v <= 100000, { message: "Qiymat ruxsat etilgan chegaradan tashqarida" }),
    type: z.enum(['RESTOCK', 'MANUAL_ADJUSTMENT']).default('MANUAL_ADJUSTMENT'),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    mode: z.literal('set'),
    newStock: z.coerce.number().int().min(0, "Qoldiq manfiy bo'lishi mumkin emas").max(100000),
    expectedStock: z.coerce.number().int().min(0).max(100000),
    type: z.enum(['RESTOCK', 'MANUAL_ADJUSTMENT']).default('MANUAL_ADJUSTMENT'),
    note: z.string().trim().max(500).optional(),
  }),
]);

export const adminMovementsQuerySchema = paginationQuerySchema.extend({
  variantId: uuidSchema.optional(),
  type: z.enum(STOCK_MOVEMENT_TYPES).optional(),
});

export interface AdminInventoryItemDto {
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
  stock: number;
  isArchived: boolean;
  updatedAt: string;
}

export interface AdminStockMovementDto {
  id: string;
  variantId: string;
  productName: string;
  size: string;
  color: string;
  sku: string;
  orderNumber: string | null;
  actorName: string | null;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  note: string | null;
  createdAt: string;
}

// --- Admin Coupons ---
const couponCoreSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Kupon kodi kamida 2 ta belgidan iborat bo'lishi kerak")
    .max(50)
    .regex(/^[A-Z0-9_-]+$/, "Kupon kodi faqat lotin harflari, raqamlar, '-' va '_' dan iborat bo'lishi kerak"),
  discountPercent: z.coerce
    .number()
    .int()
    .min(1, 'Chegirma kamida 1% bo‘lishi kerak')
    .max(99, "Chegirma 99% dan oshmasligi kerak"),
  minOrderAmount: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  maxUsageTotal: z.union([z.coerce.number().int().min(1).max(1_000_000), z.null()]).optional(),
  maxUsagePerUser: z.union([z.coerce.number().int().min(1).max(10000), z.null()]).optional(),
  startsAt: z.string().datetime({ offset: true }),
  expiresAt: z.string().datetime({ offset: true }),
  isActive: z.boolean().default(true),
});

export const createCouponSchema = couponCoreSchema.refine(
  (d) => new Date(d.expiresAt) > new Date(d.startsAt),
  { message: "Tugash sanasi boshlanish sanasidan keyin bo'lishi kerak", path: ['expiresAt'] },
);

export const updateCouponSchema = couponCoreSchema.partial();

export const adminCouponsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(50).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export interface AdminCouponDto {
  id: string;
  code: string;
  discountPercent: number;
  minOrderAmount: number;
  maxUsageTotal: number | null;
  maxUsagePerUser: number | null;
  activeUsagesCount: number;
  ordersCount: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Admin Reviews ---
export const adminReviewsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: z.enum(REVIEW_STATUSES).optional(),
});

export const adminUpdateReviewStatusSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

export interface AdminReviewDto {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
}

// --- Admin Settings ---
const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('https://') || v.startsWith('http://'), {
    message: "Havola http:// yoki https:// bilan boshlanishi kerak",
  })
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

export const updateStoreSettingsSchema = z.object({
  storeName: z.string().trim().min(2, "Do'kon nomini kiriting").max(120).optional(),
  logoUrl: optionalUrlSchema,
  phone: optionalText(30),
  email: z
    .string()
    .trim()
    .max(255)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Email formati noto'g'ri",
    })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  address: optionalText(255),
  workingHours: optionalText(120),
  socialLinks: z
    .object({
      instagram: optionalUrlSchema,
      telegram: optionalUrlSchema,
      facebook: optionalUrlSchema,
    })
    .nullable()
    .optional(),
  deliveryFee: z.coerce.number().int().min(0).max(10_000_000).optional(),
  freeDeliveryThreshold: z.coerce.number().int().min(0).max(100_000_000).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  bankTransferDetails: z
    .object({
      bankName: z.string().trim().min(1, 'Bank nomini kiriting').max(120),
      cardNumber: z.string().trim().min(4, 'Karta raqamini kiriting').max(64),
      holderName: z.string().trim().min(2, 'Karta egasini kiriting').max(120),
      note: optionalText(300),
    })
    .nullable()
    .optional(),
  heroBanner: z
    .object({
      title: z.string().trim().min(2, 'Sarlavhani kiriting').max(160),
      subtitle: z.string().trim().max(400).default(''),
      ctaLabel: z.string().trim().max(60).default('Katalogni ko‘rish'),
      ctaHref: z
        .string()
        .trim()
        .max(200)
        .refine((v) => v.startsWith('/'), { message: "Havola '/' bilan boshlanishi kerak" })
        .default('/shop'),
      imageUrl: optionalUrlSchema,
    })
    .nullable()
    .optional(),
});

export interface AdminStoreSettingsDto {
  storeName: string;
  logoUrl: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  workingHours: string | null;
  socialLinks: {
    instagram?: string;
    telegram?: string;
    facebook?: string;
  } | null;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  lowStockThreshold: number;
  bankTransferDetails: BankTransferDetailsDto | null;
  heroBanner: HeroBannerDto | null;
  updatedAt: string;
}

// --- Admin Dashboard ---
export const adminDashboardQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export interface AdminDashboardDto {
  dateRange: {
    from: string;
    to: string;
  };
  lowStockThreshold: number;
  revenue: number;
  ordersCount: number;
  pendingOrdersCount: number;
  productsCount: number;
  customersCount: number;
  usersCount: number;
  categoriesCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  monthlySeries: Array<{
    month: string; // YYYY-MM
    ordersCount: number;
    revenue: number;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    total: number;
    createdAt: string;
  }>;
  bestSellers: Array<{
    productId: string;
    productName: string;
    productSlug: string;
    imageUrl: string | null;
    unitsDelivered: number;
    revenue: number;
  }>;
  newCustomers: Array<{
    id: string;
    fullName: string;
    email: string;
    createdAt: string;
  }>;
}

export type AdminOrdersQuery = z.infer<typeof adminOrdersQuerySchema>;
export type AdminUpdateOrderStatusInput = z.infer<typeof adminUpdateOrderStatusSchema>;
export type AdminUpdatePaymentStatusInput = z.infer<typeof adminUpdatePaymentStatusSchema>;
export type AdminCustomersQuery = z.infer<typeof adminCustomersQuerySchema>;
export type AdminAdjustStockInput = z.infer<typeof adminAdjustStockSchema>;
export type AdminInventoryQuery = z.infer<typeof adminInventoryQuerySchema>;
export type AdminMovementsQuery = z.infer<typeof adminMovementsQuerySchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type AdminCouponsQuery = z.infer<typeof adminCouponsQuerySchema>;
export type AdminReviewsQuery = z.infer<typeof adminReviewsQuerySchema>;
export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>;
export type AdminDashboardQuery = z.infer<typeof adminDashboardQuerySchema>;
