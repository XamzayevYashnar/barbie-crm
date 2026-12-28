import type { AppliedCouponDto, BankTransferDetailsDto } from '@bella/shared';
import type { Prisma } from '../../generated/prisma/client.js';

export function effectiveUnitPrice(price: number, discountPrice: number | null): number {
  if (discountPrice !== null && discountPrice < price) return discountPrice;
  return price;
}

export function pickVariantImage(
  images: Array<{ url: string; color: string | null; isMain: boolean }>,
  variantColor: string,
): string | null {
  const colorMatch = images.find(
    (img) => img.color?.toLowerCase() === variantColor.toLowerCase(),
  );
  if (colorMatch) return colorMatch.url;
  const main = images.find((img) => img.isMain);
  return main?.url ?? images[0]?.url ?? null;
}

export function computeCouponDiscount(subtotal: number, discountPercent: number): number {
  if (discountPercent <= 0 || subtotal <= 0) return 0;
  return Math.round((subtotal * discountPercent) / 100);
}

export function computeDeliveryFee(
  amountAfterDiscount: number,
  deliveryFee: number,
  freeDeliveryThreshold: number,
): number {
  if (freeDeliveryThreshold > 0 && amountAfterDiscount >= freeDeliveryThreshold) {
    return 0;
  }
  return Math.max(0, deliveryFee);
}

export function parseBankTransferDetails(raw: unknown): BankTransferDetailsDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const bankName = typeof obj.bankName === 'string' ? obj.bankName.trim() : '';
  const cardNumber = typeof obj.cardNumber === 'string' ? obj.cardNumber.trim() : '';
  const holderName = typeof obj.holderName === 'string' ? obj.holderName.trim() : '';
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined;
  if (!bankName || !cardNumber || !holderName) return null;
  return { bankName, cardNumber, holderName, note };
}

export interface CouponValidationResult {
  couponId: string | null;
  applied: AppliedCouponDto | null;
  error: { code: string; message: string } | null;
}

export async function evaluateCoupon(
  tx: Prisma.TransactionClient,
  rawCode: string,
  subtotal: number,
  userId: string | null,
  lockForUpdate = false,
): Promise<CouponValidationResult> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { couponId: null, applied: null, error: null };
  }

  let coupon: {
    id: string;
    code: string;
    discountPercent: number;
    minOrderAmount: number;
    maxUsageTotal: number | null;
    maxUsagePerUser: number | null;
    startsAt: Date;
    expiresAt: Date;
    isActive: boolean;
  } | null = null;

  if (lockForUpdate) {
    const locked = await tx.$queryRaw<
      Array<{
        id: string;
        code: string;
        discount_percent: number;
        min_order_amount: number;
        max_usage_total: number | null;
        max_usage_per_user: number | null;
        starts_at: Date;
        expires_at: Date;
        is_active: boolean;
      }>
    >`
      SELECT id, code, discount_percent, min_order_amount, max_usage_total, max_usage_per_user, starts_at, expires_at, is_active
      FROM coupons
      WHERE UPPER(code) = ${code}
      FOR UPDATE
    `;
    const row = locked[0];
    if (row) {
      coupon = {
        id: row.id,
        code: row.code,
        discountPercent: row.discount_percent,
        minOrderAmount: row.min_order_amount,
        maxUsageTotal: row.max_usage_total,
        maxUsagePerUser: row.max_usage_per_user,
        startsAt: row.starts_at,
        expiresAt: row.expires_at,
        isActive: row.is_active,
      };
    }
  } else {
    coupon = await tx.coupon.findUnique({ where: { code } });
  }

  if (!coupon || !coupon.isActive) {
    return {
      couponId: null,
      applied: null,
      error: { code: 'COUPON_INVALID', message: 'Kupon topilmadi yoki faol emas' },
    };
  }

  const now = new Date();
  if (now < coupon.startsAt || now > coupon.expiresAt) {
    return {
      couponId: null,
      applied: null,
      error: { code: 'COUPON_EXPIRED', message: 'Kuponning amal qilish muddati tugagan yoki hali boshlanmagan' },
    };
  }

  if (subtotal < coupon.minOrderAmount) {
    return {
      couponId: null,
      applied: null,
      error: {
        code: 'COUPON_MIN_AMOUNT',
        message: `Bu kupon kamida ${coupon.minOrderAmount.toLocaleString('ru-RU')} so'mlik buyurtma uchun amal qiladi`,
      },
    };
  }

  if (coupon.maxUsageTotal !== null) {
    const activeTotal = await tx.couponUsage.count({
      where: { couponId: coupon.id, releasedAt: null },
    });
    if (activeTotal >= coupon.maxUsageTotal) {
      return {
        couponId: null,
        applied: null,
        error: { code: 'COUPON_LIMIT_REACHED', message: 'Kupon ishlatish limiti tugagan' },
      };
    }
  }

  if (userId && coupon.maxUsagePerUser !== null) {
    const userCount = await tx.couponUsage.count({
      where: { couponId: coupon.id, userId, releasedAt: null },
    });
    if (userCount >= coupon.maxUsagePerUser) {
      return {
        couponId: null,
        applied: null,
        error: {
          code: 'COUPON_USER_LIMIT_REACHED',
          message: 'Siz ushbu kupondan maksimal marta foydalangansiz',
        },
      };
    }
  }

  const discountAmount = computeCouponDiscount(subtotal, coupon.discountPercent);
  return {
    couponId: coupon.id,
    applied: {
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      discountAmount,
    },
    error: null,
  };
}
