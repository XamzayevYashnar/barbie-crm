import { z } from 'zod';
import { optionalPhoneSchema, passwordSchema, phoneSchema } from './common.js';

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak")
    .max(120, 'Ism juda uzun')
    .optional(),
  phone: optionalPhoneSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Joriy parolni kiriting').max(128),
  newPassword: passwordSchema,
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).optional(),
  recipientName: z
    .string()
    .trim()
    .min(2, "Qabul qiluvchi ismini kiriting")
    .max(120, 'Ism juda uzun'),
  phone: phoneSchema,
  region: z.string().trim().min(2, 'Viloyatni tanlang').max(100),
  city: z.string().trim().min(2, 'Shahar yoki tumanni kiriting').max(100),
  street: z.string().trim().min(3, "Ko'cha va uy manzilini kiriting").max(255),
  isDefault: z.boolean().optional().default(false),
});

export const updateAddressSchema = addressSchema.partial();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
