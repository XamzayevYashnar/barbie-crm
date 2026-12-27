import type { UserRole } from '../constants.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  isBlocked: boolean;
  createdAt: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  user: AuthUser;
}

export interface AddressDto {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  region: string;
  city: string;
  street: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCardDto {
  id: string;
  name: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  imageUrl: string | null;
  categoryName?: string;
  badge?: string | null;
  inStock: boolean;
}
