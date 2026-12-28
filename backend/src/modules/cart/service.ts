import type {
  AddCartItemInput,
  CartDto,
  CartItemDto,
  CartMergeResultDto,
  MergeCartInput,
  UpdateCartItemInput,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { Errors } from '../../utils/errors.js';

function pickVariantImage(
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

function effectivePrice(price: number, discountPrice: number | null): number {
  if (discountPrice !== null && discountPrice < price) return discountPrice;
  return price;
}

async function getOrCreateCartId(userId: string): Promise<string> {
  const cart = await prisma.cart.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: { id: true },
  });
  return cart.id;
}

export async function getCart(userId: string): Promise<CartDto> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          variant: {
            include: {
              product: {
                include: {
                  category: { select: { name: true, isActive: true } },
                  images: {
                    orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
                    select: { url: true, color: true, isMain: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!cart) {
    return { items: [], totalQuantity: 0, subtotal: 0, hasIssues: false };
  }

  let totalQuantity = 0;
  let subtotal = 0;
  let hasIssues = false;

  const items: CartItemDto[] = cart.items.map((item) => {
    const v = item.variant;
    const p = v.product;
    const unitPrice = effectivePrice(p.price, p.discountPrice);
    const productActive = p.status === 'PUBLISHED' && p.category.isActive && !v.isArchived;

    let stockIssue: CartItemDto['stockIssue'] = null;
    if (!productActive) {
      stockIssue = 'UNAVAILABLE';
      hasIssues = true;
    } else if (v.stock <= 0) {
      stockIssue = 'OUT_OF_STOCK';
      hasIssues = true;
    } else if (item.quantity > v.stock) {
      stockIssue = 'INSUFFICIENT_STOCK';
      hasIssues = true;
    }

    const lineTotal = unitPrice * item.quantity;
    if (productActive) {
      totalQuantity += item.quantity;
      subtotal += lineTotal;
    }

    return {
      id: item.id,
      variantId: v.id,
      productId: p.id,
      productName: p.name,
      productSlug: p.slug,
      categoryName: p.category.name,
      imageUrl: pickVariantImage(p.images, v.color),
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: v.sku,
      quantity: item.quantity,
      regularPrice: p.price,
      discountPrice: p.discountPrice,
      unitPrice,
      lineTotal,
      availableStock: v.stock,
      isAvailable: productActive && v.stock > 0,
      stockIssue,
    };
  });

  return { items, totalQuantity, subtotal, hasIssues };
}

export async function addCartItem(userId: string, input: AddCartItemInput): Promise<CartDto> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: input.variantId },
    include: {
      product: {
        select: {
          status: true,
          category: { select: { isActive: true } },
        },
      },
    },
  });

  if (
    !variant ||
    variant.isArchived ||
    variant.product.status !== 'PUBLISHED' ||
    !variant.product.category.isActive
  ) {
    throw Errors.notFound('VARIANT_NOT_FOUND', 'Mahsulot varianti topilmadi');
  }

  if (variant.stock <= 0) {
    throw Errors.conflict('OUT_OF_STOCK', 'Bu mahsulot hozirda mavjud emas');
  }

  const cartId = await getOrCreateCartId(userId);
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId: input.variantId } },
  });

  const nextQty = (existing?.quantity ?? 0) + input.quantity;
  if (nextQty > variant.stock) {
    throw Errors.conflict(
      'INSUFFICIENT_STOCK',
      `Omborda faqat ${variant.stock} dona mavjud`,
    );
  }

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId: input.variantId } },
    update: { quantity: nextQty },
    create: { cartId, variantId: input.variantId, quantity: nextQty },
  });

  return getCart(userId);
}

export async function updateCartItem(
  userId: string,
  itemId: string,
  input: UpdateCartItemInput,
): Promise<CartDto> {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
    include: {
      variant: {
        include: {
          product: {
            select: {
              status: true,
              category: { select: { isActive: true } },
            },
          },
        },
      },
    },
  });

  if (!item) {
    throw Errors.notFound('CART_ITEM_NOT_FOUND', 'Savat elementi topilmadi');
  }

  if (
    item.variant.isArchived ||
    item.variant.product.status !== 'PUBLISHED' ||
    !item.variant.product.category.isActive
  ) {
    throw Errors.conflict('VARIANT_UNAVAILABLE', 'Bu variant endi mavjud emas');
  }

  if (item.variant.stock <= 0) {
    throw Errors.conflict('OUT_OF_STOCK', 'Bu mahsulot hozirda mavjud emas');
  }

  if (input.quantity > item.variant.stock) {
    throw Errors.conflict(
      'INSUFFICIENT_STOCK',
      `Omborda faqat ${item.variant.stock} dona mavjud`,
    );
  }

  await prisma.cartItem.update({
    where: { id: itemId },
    data: { quantity: input.quantity },
  });

  return getCart(userId);
}

export async function removeCartItem(userId: string, itemId: string): Promise<CartDto> {
  const existing = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
    select: { id: true },
  });
  if (!existing) {
    throw Errors.notFound('CART_ITEM_NOT_FOUND', 'Savat elementi topilmadi');
  }
  await prisma.cartItem.delete({ where: { id: itemId } });
  return getCart(userId);
}

/**
 * Idempotent guest cart merge:
 * uses max(existingQuantity, guestQuantity) capped at live stock so retrying
 * the same merge request never doubles quantities.
 */
export async function mergeCart(
  userId: string,
  input: MergeCartInput,
): Promise<CartMergeResultDto> {
  const adjusted: CartMergeResultDto['adjusted'] = [];
  const skipped: CartMergeResultDto['skipped'] = [];
  let mergedCount = 0;

  if (input.items.length === 0) {
    return { cart: await getCart(userId), mergedCount: 0, adjusted, skipped };
  }

  // Deduplicate input variant IDs by max quantity so repeats never inflate.
  const desiredMap = new Map<string, number>();
  for (const item of input.items) {
    const prev = desiredMap.get(item.variantId) ?? 0;
    if (item.quantity > prev) desiredMap.set(item.variantId, item.quantity);
  }

  const variantIds = Array.from(desiredMap.keys());
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: {
      product: {
        select: {
          status: true,
          category: { select: { isActive: true } },
        },
      },
    },
  });
  const variantMap = new Map(variants.map((v) => [v.id, v]));

  const cartId = await getOrCreateCartId(userId);
  const existingItems = await prisma.cartItem.findMany({
    where: { cartId, variantId: { in: variantIds } },
    select: { variantId: true, quantity: true },
  });
  const existingMap = new Map(existingItems.map((i) => [i.variantId, i.quantity]));

  await prisma.$transaction(async (tx) => {
    for (const [variantId, requested] of desiredMap.entries()) {
      const variant = variantMap.get(variantId);
      if (!variant) {
        skipped.push({ variantId, reason: 'NOT_FOUND' });
        continue;
      }
      if (
        variant.isArchived ||
        variant.product.status !== 'PUBLISHED' ||
        !variant.product.category.isActive
      ) {
        skipped.push({ variantId, reason: 'UNAVAILABLE' });
        continue;
      }
      if (variant.stock <= 0) {
        skipped.push({ variantId, reason: 'OUT_OF_STOCK' });
        continue;
      }

      const existingQty = existingMap.get(variantId) ?? 0;
      const targetQty = Math.min(variant.stock, Math.max(existingQty, requested));

      if (targetQty < requested) {
        adjusted.push({ variantId, requested, applied: targetQty });
      }

      if (existingQty !== targetQty) {
        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId, variantId } },
          update: { quantity: targetQty },
          create: { cartId, variantId, quantity: targetQty },
        });
      }
      mergedCount += 1;
    }
  });

  return {
    cart: await getCart(userId),
    mergedCount,
    adjusted,
    skipped,
  };
}
