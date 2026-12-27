import { z } from 'zod';

export const uploadSignatureBodySchema = z.object({
  folder: z.enum(['products', 'categories', 'banners']).optional().default('products'),
});

export type UploadSignatureBody = z.infer<typeof uploadSignatureBodySchema>;
