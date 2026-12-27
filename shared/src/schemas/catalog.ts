import { z } from 'zod';
import {
  AUDIENCES,
  PRODUCT_STATUSES,
  type Audience,
  type ProductStatus,
} from '../constants.js';
import { paginationQuerySchema, uuidSchema } from './common.js';

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug kamida 2 ta belgidan iborat bo'lishi kerak")
  .max(220, 'Slug juda uzun')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug faqat kichik lotin harflari, raqamlar va '-' dan iborat bo'lishi kerak");

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((v) => v.startsWith('https://') || v.startsWith('http://'), {
    message: "Rasm havolasi noto'g'ri",
  });

// --- Categories ---
const categoryCoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Kategoriya nomi kamida 2 ta belgidan iborat bo'lishi kerak")
    .max(120, 'Nom juda uzun'),
  slug: slugSchema,
  imageUrl: imageUrlSchema.nullable().optional(),
  imageId: z.string().trim().max(255).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export const createCategorySchema = categoryCoreSchema.extend({
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = categoryCoreSchema.partial();

export const adminCategoryQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

// --- Products ---
export const productImageInputSchema = z.object({
  id: uuidSchema.optional(),
  url: imageUrlSchema,
  publicId: z.string().trim().max(255).nullable().optional(),
  color: z
    .string()
    .trim()
    .max(60)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  altText: z
    .string()
    .trim()
    .max(255)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  isMain: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const productVariantInputSchema = z.object({
  id: uuidSchema.optional(),
  size: z.string().trim().min(1, "O'lchamni kiriting").max(30),
  color: z.string().trim().min(1, 'Rangni kiriting').max(60),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Rang kodi #RRGGBB formatida bo'lishi kerak")
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  sku: z
    .string()
    .trim()
    .min(2, 'SKU kamida 2 ta belgidan iborat bo‘lishi kerak')
    .max(80)
    .transform((v) => v.toUpperCase()),
  stock: z.coerce.number().int().min(0, "Qoldiq manfiy bo'lishi mumkin emas").max(100000),
  isArchived: z.boolean().default(false),
});

export const sizeGuideRowSchema = z.object({
  size: z.string().trim().min(1).max(20),
  chest: z.string().trim().max(40).optional(),
  waist: z.string().trim().max(40).optional(),
  hips: z.string().trim().max(40).optional(),
  length: z.string().trim().max(40).optional(),
});

export const sizeGuideSchema = z.object({
  unit: z.literal('cm').default('cm'),
  rows: z.array(sizeGuideRowSchema).max(30),
});

const productCoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Mahsulot nomi kamida 2 ta belgidan iborat bo'lishi kerak")
    .max(200, 'Nom juda uzun'),
  slug: slugSchema,
  description: z
    .string()
    .trim()
    .min(10, "Tavsif kamida 10 ta belgidan iborat bo'lishi kerak")
    .max(5000, 'Tavsif juda uzun'),
  price: z.coerce.number().int().min(0, "Narx manfiy bo'lishi mumkin emas").max(1_000_000_000),
  discountPrice: z.union([z.coerce.number().int().min(0).max(1_000_000_000), z.null()]).optional(),
  categoryId: uuidSchema,
  audience: z.enum(AUDIENCES),
  status: z.enum(PRODUCT_STATUSES),
  sizeGuide: sizeGuideSchema.nullable().optional(),
  images: z.array(productImageInputSchema).max(20),
  variants: z.array(productVariantInputSchema).max(100),
});

const productBaseSchema = productCoreSchema.extend({
  status: z.enum(PRODUCT_STATUSES).default('DRAFT'),
  images: z.array(productImageInputSchema).max(20).default([]),
  variants: z.array(productVariantInputSchema).max(100).default([]),
});

function validateProductBusinessRules(
  data: {
    price?: number;
    discountPrice?: number | null;
    status?: ProductStatus;
    variants?: Array<{ size: string; color: string; sku: string; isArchived?: boolean }>;
  },
  ctx: z.RefinementCtx,
) {
  if (
    data.discountPrice !== undefined &&
    data.discountPrice !== null &&
    data.price !== undefined &&
    data.discountPrice >= data.price
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['discountPrice'],
      message: "Chegirma narxi asosiy narxdan past bo'lishi kerak",
    });
  }

  if (data.variants) {
    const seenPairs = new Set<string>();
    const seenSkus = new Set<string>();
    data.variants.forEach((v, idx) => {
      const pairKey = `${v.size.toLowerCase()}::${v.color.toLowerCase()}`;
      if (seenPairs.has(pairKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants', idx, 'size'],
          message: `Takroriy variant: ${v.color} / ${v.size}`,
        });
      }
      seenPairs.add(pairKey);

      const skuKey = v.sku.toUpperCase();
      if (seenSkus.has(skuKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants', idx, 'sku'],
          message: `Takroriy SKU: ${v.sku}`,
        });
      }
      seenSkus.add(skuKey);
    });

    if (data.status === 'PUBLISHED') {
      const activeVariants = data.variants.filter((v) => !v.isArchived);
      if (activeVariants.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants'],
          message: "Mahsulotni nashr qilish uchun kamida 1 ta faol variant bo'lishi kerak",
        });
      }
    }
  }
}

export const createProductSchema = productBaseSchema.superRefine(validateProductBusinessRules);

export const updateProductSchema = productCoreSchema.partial().superRefine((data, ctx) => {
  validateProductBusinessRules(data, ctx);
});

export const adminProductQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  categoryId: uuidSchema.optional(),
  audience: z.enum(AUDIENCES).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
});

// --- DTOs ---
export interface AdminCategoryDto {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  imageId: string | null;
  sortOrder: number;
  isActive: boolean;
  productsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImageDto {
  id: string;
  url: string;
  publicId: string | null;
  color: string | null;
  altText: string | null;
  isMain: boolean;
  sortOrder: number;
}

export interface ProductVariantDto {
  id: string;
  size: string;
  color: string;
  colorHex: string | null;
  sku: string;
  stock: number;
  isArchived: boolean;
  inOrders?: boolean;
}

export interface SizeGuideDto {
  unit: 'cm';
  rows: Array<{
    size: string;
    chest?: string;
    waist?: string;
    hips?: string;
    length?: string;
  }>;
}

export interface AdminProductListItemDto {
  id: string;
  name: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  audience: Audience;
  status: ProductStatus;
  categoryId: string;
  categoryName: string;
  mainImageUrl: string | null;
  variantsCount: number;
  totalStock: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductDetailDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountPrice: number | null;
  audience: Audience;
  status: ProductStatus;
  categoryId: string;
  categoryName: string;
  sizeGuide: SizeGuideDto | null;
  images: ProductImageDto[];
  variants: ProductVariantDto[];
  totalStock: number;
  inOrders: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UploadSignatureResponse {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
}

export interface UploadedImageResponse {
  url: string;
  publicId: string;
}

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductImageInput = z.infer<typeof productImageInputSchema>;
export type ProductVariantInput = z.infer<typeof productVariantInputSchema>;
