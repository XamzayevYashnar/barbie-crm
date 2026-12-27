import type {
  AddressDto,
  AddressInput,
  AuthUser,
  ChangePasswordInput,
  UpdateAddressInput,
  UpdateProfileInput,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { hashPassword, verifyPassword } from '../../utils/crypto.js';
import { Errors } from '../../utils/errors.js';

function toAuthUser(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isBlocked: boolean;
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    isBlocked: user.isBlocked,
    createdAt: user.createdAt.toISOString(),
  };
}

function toAddressDto(addr: {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  region: string;
  city: string;
  street: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): AddressDto {
  return {
    id: addr.id,
    label: addr.label,
    recipientName: addr.recipientName,
    phone: addr.phone,
    region: addr.region,
    city: addr.city,
    street: addr.street,
    isDefault: addr.isDefault,
    createdAt: addr.createdAt.toISOString(),
    updatedAt: addr.updatedAt.toISOString(),
  };
}

export async function getMe(userId: string): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isBlocked: true,
      createdAt: true,
    },
  });
  if (!user) throw Errors.notFound('USER_NOT_FOUND', 'Foydalanuvchi topilmadi');
  return toAuthUser(user);
}

export async function updateMe(userId: string, input: UpdateProfileInput): Promise<AuthUser> {
  const data: { fullName?: string; phone?: string | null } = {};
  if (input.fullName !== undefined) data.fullName = input.fullName;
  if ('phone' in input) data.phone = input.phone ?? null;

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isBlocked: true,
      createdAt: true,
    },
  });
  return toAuthUser(user);
}

export async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw Errors.notFound('USER_NOT_FOUND', 'Foydalanuvchi topilmadi');

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw Errors.badRequest('WRONG_PASSWORD', "Joriy parol noto'g'ri");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });
}

export async function listAddresses(userId: string): Promise<AddressDto[]> {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(toAddressDto);
}

export async function createAddress(userId: string, input: AddressInput): Promise<AddressDto> {
  const address = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    const existingCount = await tx.address.count({ where: { userId } });
    return tx.address.create({
      data: {
        userId,
        label: input.label ?? null,
        recipientName: input.recipientName,
        phone: input.phone,
        region: input.region,
        city: input.city,
        street: input.street,
        isDefault: input.isDefault || existingCount === 0,
      },
    });
  });
  return toAddressDto(address);
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: UpdateAddressInput,
): Promise<AddressDto> {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true },
  });
  if (!existing) throw Errors.notFound('ADDRESS_NOT_FOUND', 'Manzil topilmadi');

  const address = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    return tx.address.update({
      where: { id: addressId },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.region !== undefined ? { region: input.region } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.street !== undefined ? { street: input.street } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      },
    });
  });
  return toAddressDto(address);
}

export async function deleteAddress(userId: string, addressId: string): Promise<void> {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true },
  });
  if (!existing) throw Errors.notFound('ADDRESS_NOT_FOUND', 'Manzil topilmadi');
  await prisma.address.delete({ where: { id: addressId } });
}
