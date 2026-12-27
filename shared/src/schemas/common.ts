import { z } from 'zod';
import { MAX_PAGINATION_LIMIT, PHONE_REGEX } from '../constants.js';

export const uuidSchema = z.uuid("Noto'g'ri identifikator");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Email manzili noto'g'ri")
  .max(255, 'Email juda uzun');

export const passwordSchema = z
  .string()
  .min(8, "Parol kamida 8 ta belgidan iborat bo'lishi kerak")
  .max(128, 'Parol juda uzun');

export const phoneSchema = z
  .string()
  .trim()
  .regex(PHONE_REGEX, "Telefon raqami +998XXXXXXXXX formatida bo'lishi kerak");

export const optionalPhoneSchema = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional()
  .refine((v) => v === undefined || PHONE_REGEX.test(v), {
    message: "Telefon raqami +998XXXXXXXXX formatida bo'lishi kerak",
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGINATION_LIMIT).default(20),
});
