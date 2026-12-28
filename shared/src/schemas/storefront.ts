import { z } from 'zod';
import { AUDIENCES, type Audience } from '../constants.js';
import type { ProductCardDto } from '../types/index.js';
import type { ProductImageDto, ProductVariantDto, SizeGuideDto } from './catalog.js';
import { emailSchema, paginationQuerySchema } from './common.js';

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'popular'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

const queryBoolSchema = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const optionalPriceSchema = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.coerce.number().int().min(0).max(1_000_000_000).optional(),
);

export const publicProductsQuerySchema = paginationQuerySchema
  .extend({
    limit: z.coerce.number().int().min(1).max(48).default(12),
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().toLowerCase().max(140).optional(),
    audience: z.enum(AUDIENCES).optional(),
    minPrice: optionalPriceSchema,
    maxPrice: optionalPriceSchema,
    size: z.string().trim().max(30).optional(),
    color: z.string().trim().max(60).optional(),
    inStock: queryBoolSchema.optional(),
    discount: queryBoolSchema.optional(),
    sort: z.enum(PRODUCT_SORTS).default('newest'),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimal narx maksimal narxdan katta bo'lishi mumkin emas",
      path: ['maxPrice'],
    },
  );

export const newsletterSchema = z.object({
  email: emailSchema,
});

export const publicReviewsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type PublicProductsQuery = z.infer<typeof publicProductsQuerySchema>;
export type NewsletterInput = z.infer<typeof newsletterSchema>;
export type PublicReviewsQuery = z.infer<typeof publicReviewsQuerySchema>;

export interface PublicCategoryDto {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  sortOrder: number;
  productsCount: number;
}

export interface HeroBannerDto {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
}

export interface PublicStoreSettingsDto {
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
  heroBanner: HeroBannerDto | null;
}

export interface ColorFacetDto {
  name: string;
  hex: string | null;
}

export interface ShopFacetsDto {
  sizes: string[];
  colors: ColorFacetDto[];
}

export interface PublicProductsDataDto {
  items: ProductCardDto[];
  facets: ShopFacetsDto;
}

export interface HomeProductsDto {
  newArrivals: ProductCardDto[];
  bestSellers: ProductCardDto[];
  trending: ProductCardDto[];
  discounts: ProductCardDto[];
}

export interface ReviewSummaryDto {
  averageRating: number;
  count: number;
}

export interface PublicReviewDto {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: string;
}

export interface PublicReviewsDataDto {
  items: PublicReviewDto[];
  summary: ReviewSummaryDto;
}

export interface PublicProductDetailDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountPrice: number | null;
  audience: Audience;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  sizeGuide: SizeGuideDto | null;
  images: ProductImageDto[];
  variants: ProductVariantDto[];
  totalStock: number;
  inStock: boolean;
  reviewSummary: ReviewSummaryDto;
  relatedProducts: ProductCardDto[];
}
