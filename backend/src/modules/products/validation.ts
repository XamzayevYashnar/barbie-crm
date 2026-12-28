import {
  publicProductsQuerySchema,
  publicReviewsQuerySchema,
  uuidSchema,
} from '@bella/shared';
import { z } from 'zod';

export { publicProductsQuerySchema, publicReviewsQuerySchema };

export const productSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(220),
});

export const productIdParamSchema = z.object({
  id: uuidSchema,
});
