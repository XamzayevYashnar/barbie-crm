import { z } from 'zod';
import { uuidSchema } from '@bella/shared';

export {
  addressSchema,
  changePasswordSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '@bella/shared';

export const addressIdParamSchema = z.object({
  id: uuidSchema,
});
