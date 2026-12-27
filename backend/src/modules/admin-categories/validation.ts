import { z } from 'zod';
import { uuidSchema } from '@bella/shared';

export {
  adminCategoryQuerySchema,
  createCategorySchema,
  updateCategorySchema,
} from '@bella/shared';

export const categoryIdParamSchema = z.object({
  id: uuidSchema,
});
