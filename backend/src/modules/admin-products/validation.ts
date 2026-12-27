import { z } from 'zod';
import { uuidSchema } from '@bella/shared';

export {
  adminProductQuerySchema,
  createProductSchema,
  updateProductSchema,
} from '@bella/shared';

export const productIdParamSchema = z.object({
  id: uuidSchema,
});
