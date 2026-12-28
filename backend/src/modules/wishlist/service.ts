import type { WishlistItemDto } from '@bella/shared';
import { prisma } from '../../config/db.js';
import { Errors } from '../../utils/errors.js';

export async function listWishlist(userId: string): Promise<WishlistItemDto[]> {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: 'desc' },
        where: {
          product: {
            status: 'PUBLISHED',
            category: { isActive: true },
          },
        },
        include: {
          product: {
            include: {
              category: { select: { name: true } },
              images: {
                orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
                take: 1,
                select: { url: true },
              },
              variants: {
                where: { isArchived: false },
                select: { stock: true },
              },
            },
          },
        },
      },
    },
  });

  if (!wishlist) return [];

  return wishlist.items.map((item) => ({
    id: item.id,
    productId: item.productId,
    addedAt: item.createdAt.toISOString(),
    product: {
      id: item.product.id,
      name: item.product.name,
      slug: item.product.slug,
      price: item.product.price,
      discountPrice: item.product.discountPrice,
      imageUrl: item.product.images[0]?.url ?? null,
      categoryName: item.product.category.name,
      inStock: item.product.variants.some((v) => v.stock > 0),
    },
  }));
}

export async function addToWishlist(userId: string, productId: string): Promise<WishlistItemDto[]> {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: 'PUBLISHED',
      category: { isActive: true },
    },
    select: { id: true },
  });

  if (!product) {
    throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');
  }

  const wishlist = await prisma.wishlist.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: { id: true },
  });

  await prisma.wishlistItem.upsert({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
    update: {},
    create: { wishlistId: wishlist.id, productId },
  });

  return listWishlist(userId);
}

export async function removeFromWishlist(
  userId: string,
  productId: string,
): Promise<WishlistItemDto[]> {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (wishlist) {
    await prisma.wishlistItem.deleteMany({
      where: { wishlistId: wishlist.id, productId },
    });
  }

  return listWishlist(userId);
}
