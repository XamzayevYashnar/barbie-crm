import type {
  AdminProductDetailDto,
  AdminProductListItemDto,
  Audience,
  CreateProductInput,
  ProductStatus,
  SizeGuideDto,
  UpdateProductInput,
} from '@bella/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../config/db.js';
import { Errors } from '../../utils/errors.js';

export interface ListProductsQuery {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  audience?: Audience;
  status?: ProductStatus;
}

function normalizeImages(
  images: Array<{
    url: string;
    publicId?: string | null;
    color?: string | null;
    altText?: string | null;
    isMain?: boolean;
    sortOrder?: number;
  }>,
) {
  if (images.length === 0) return [];
  const mainIndex = images.findIndex((img) => img.isMain);
  const resolvedMainIdx = mainIndex >= 0 ? mainIndex : 0;
  return images.map((img, idx) => ({
    url: img.url,
    publicId: img.publicId ?? null,
    color: img.color ?? null,
    altText: img.altText ?? null,
    isMain: idx === resolvedMainIdx,
    sortOrder: idx,
  }));
}

async function generateUniqueSlug(baseSlug: string): Promise<string> {
  const cleanBase = baseSlug.slice(0, 200);
  let candidate = `${cleanBase}-copy`;
  let counter = 2;
  while (await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${cleanBase}-copy-${counter++}`;
  }
  return candidate;
}

async function generateUniqueSku(baseSku: string): Promise<string> {
  const cleanBase = baseSku.slice(0, 68);
  let candidate = `${cleanBase}-COPY`;
  let counter = 2;
  while (await prisma.productVariant.findUnique({ where: { sku: candidate }, select: { id: true } })) {
    candidate = `${cleanBase}-C${counter++}`;
  }
  return candidate;
}

function toDetailDto(
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    price: number;
    discountPrice: number | null;
    audience: Audience;
    status: ProductStatus;
    categoryId: string;
    category: { name: string };
    sizeGuide: unknown;
    createdAt: Date;
    updatedAt: Date;
    images: Array<{
      id: string;
      url: string;
      publicId: string | null;
      color: string | null;
      altText: string | null;
      isMain: boolean;
      sortOrder: number;
    }>;
    variants: Array<{
      id: string;
      size: string;
      color: string;
      colorHex: string | null;
      sku: string;
      stock: number;
      isArchived: boolean;
      _count: { orderItems: number };
    }>;
  },
): AdminProductDetailDto {
  const totalStock = product.variants
    .filter((v) => !v.isArchived)
    .reduce((sum, v) => sum + v.stock, 0);
  const inOrders = product.variants.some((v) => v._count.orderItems > 0);

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    discountPrice: product.discountPrice,
    audience: product.audience,
    status: product.status,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    sizeGuide: (product.sizeGuide as SizeGuideDto | null) ?? null,
    images: product.images.map((img) => ({
      id: img.id,
      url: img.url,
      publicId: img.publicId,
      color: img.color,
      altText: img.altText,
      isMain: img.isMain,
      sortOrder: img.sortOrder,
    })),
    variants: product.variants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: v.sku,
      stock: v.stock,
      isArchived: v.isArchived,
      inOrders: v._count.orderItems > 0,
    })),
    totalStock,
    inOrders,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export async function listAdminProducts(query: ListProductsQuery) {
  const where: Prisma.ProductWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.audience ? { audience: query.audience } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
            { variants: { some: { sku: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        images: { orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        variants: { where: { isArchived: false }, select: { stock: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.product.count({ where }),
  ]);

  const items: AdminProductListItemDto[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    discountPrice: p.discountPrice,
    audience: p.audience,
    status: p.status,
    categoryId: p.categoryId,
    categoryName: p.category.name,
    mainImageUrl: p.images[0]?.url ?? null,
    variantsCount: p.variants.length,
    totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminProduct(id: string): Promise<AdminProductDetailDto> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { name: true } },
      images: { orderBy: { sortOrder: 'asc' } },
      variants: {
        include: { _count: { select: { orderItems: true } } },
        orderBy: [{ isArchived: 'asc' }, { color: 'asc' }, { size: 'asc' }],
      },
    },
  });
  if (!product) throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');
  return toDetailDto(product);
}

export async function createAdminProduct(
  input: CreateProductInput,
  actorId: string,
): Promise<AdminProductDetailDto> {
  if (input.status === 'PUBLISHED' && input.variants.filter((v) => !v.isArchived).length === 0) {
    throw Errors.badRequest(
      'NO_ACTIVE_VARIANTS',
      "Mahsulotni nashr qilish uchun kamida 1 ta faol variant bo'lishi kerak",
    );
  }

  const [category, existingSlug] = await Promise.all([
    prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } }),
    prisma.product.findUnique({ where: { slug: input.slug }, select: { id: true } }),
  ]);

  if (!category) throw Errors.badRequest('CATEGORY_NOT_FOUND', 'Kategoriya topilmadi');
  if (existingSlug) throw Errors.conflict('SLUG_EXISTS', 'Bu slug bilan mahsulot allaqachon mavjud');

  if (input.variants.length > 0) {
    const skus = input.variants.map((v) => v.sku);
    const existingSku = await prisma.productVariant.findFirst({
      where: { sku: { in: skus } },
      select: { sku: true },
    });
    if (existingSku) {
      throw Errors.conflict('SKU_EXISTS', `Bu SKU allaqachon mavjud: ${existingSku.sku}`);
    }
  }

  const normalizedImages = normalizeImages(input.images);

  const createdId = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        price: input.price,
        discountPrice: input.discountPrice ?? null,
        categoryId: input.categoryId,
        audience: input.audience,
        status: input.status,
        sizeGuide: input.sizeGuide ? (input.sizeGuide as Prisma.InputJsonValue) : Prisma.JsonNull,
        images: { create: normalizedImages },
      },
      select: { id: true },
    });

    for (const v of input.variants) {
      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex ?? null,
          sku: v.sku,
          stock: v.stock,
          isArchived: v.isArchived,
        },
        select: { id: true, stock: true },
      });

      if (variant.stock > 0) {
        await tx.stockMovement.create({
          data: {
            variantId: variant.id,
            actorId,
            type: 'INITIAL',
            quantityDelta: variant.stock,
            previousStock: 0,
            newStock: variant.stock,
            note: "Boshlang'ich qoldiq",
          },
        });
      }
    }

    return product.id;
  });

  return getAdminProduct(createdId);
}

export async function updateAdminProduct(
  id: string,
  input: UpdateProductInput,
  actorId: string,
): Promise<AdminProductDetailDto> {
  const current = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: { include: { _count: { select: { orderItems: true } } } },
    },
  });
  if (!current) throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');

  const nextPrice = input.price ?? current.price;
  const nextDiscount = input.discountPrice !== undefined ? input.discountPrice : current.discountPrice;
  if (nextDiscount !== null && nextDiscount >= nextPrice) {
    throw Errors.badRequest(
      'INVALID_DISCOUNT_PRICE',
      "Chegirma narxi asosiy narxdan past bo'lishi kerak",
    );
  }

  const nextStatus = input.status ?? current.status;
  const activeVariantsCount =
    input.variants !== undefined
      ? input.variants.filter((v) => !v.isArchived).length
      : current.variants.filter((v) => !v.isArchived).length;
  if (nextStatus === 'PUBLISHED' && activeVariantsCount === 0) {
    throw Errors.badRequest(
      'NO_ACTIVE_VARIANTS',
      "Mahsulotni nashr qilish uchun kamida 1 ta faol variant bo'lishi kerak",
    );
  }

  if (input.slug && input.slug !== current.slug) {
    const slugConflict = await prisma.product.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (slugConflict) {
      throw Errors.conflict('SLUG_EXISTS', 'Bu slug bilan mahsulot allaqachon mavjud');
    }
  }

  if (input.categoryId && input.categoryId !== current.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });
    if (!category) throw Errors.badRequest('CATEGORY_NOT_FOUND', 'Kategoriya topilmadi');
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.discountPrice !== undefined ? { discountPrice: input.discountPrice } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.audience !== undefined ? { audience: input.audience } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.sizeGuide !== undefined
          ? {
              sizeGuide: input.sizeGuide
                ? (input.sizeGuide as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            }
          : {}),
      },
    });

    if (input.images !== undefined) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      const normalized = normalizeImages(input.images);
      if (normalized.length > 0) {
        await tx.productImage.createMany({
          data: normalized.map((img) => ({ ...img, productId: id })),
        });
      }
    }

    if (input.variants !== undefined) {
      const existingById = new Map(current.variants.map((v) => [v.id, v]));
      const incomingIds = new Set(
        input.variants.map((v) => v.id).filter((v): v is string => Boolean(v)),
      );

      // Remove or archive omitted variants
      for (const existing of current.variants) {
        if (!incomingIds.has(existing.id)) {
          if (existing._count.orderItems > 0) {
            await tx.productVariant.update({
              where: { id: existing.id },
              data: { isArchived: true },
            });
          } else {
            await tx.stockMovement.deleteMany({ where: { variantId: existing.id } });
            await tx.productVariant.delete({ where: { id: existing.id } });
          }
        }
      }

      // Check SKU conflicts against other products or retained omitted variants
      const incomingIdList = [...incomingIds];
      const skus = input.variants.map((v) => v.sku);
      if (skus.length > 0) {
        const conflict = await tx.productVariant.findFirst({
          where: {
            sku: { in: skus },
            ...(incomingIdList.length > 0 ? { id: { notIn: incomingIdList } } : {}),
          },
          select: { sku: true },
        });
        if (conflict) {
          throw Errors.conflict('SKU_EXISTS', `Bu SKU allaqachon mavjud: ${conflict.sku}`);
        }
      }

      // Avoid transient unique collision when swapping SKUs across existing variants
      for (const v of input.variants) {
        if (v.id && existingById.has(v.id)) {
          const prev = existingById.get(v.id)!;
          if (prev.sku !== v.sku) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: { sku: `__TMP_${v.id}` },
            });
          }
        }
      }

      for (const v of input.variants) {
        if (v.id && existingById.has(v.id)) {
          const prev = existingById.get(v.id)!;
          await tx.productVariant.update({
            where: { id: v.id },
            data: {
              size: v.size,
              color: v.color,
              colorHex: v.colorHex ?? null,
              sku: v.sku,
              stock: v.stock,
              isArchived: v.isArchived,
            },
          });
          if (v.stock !== prev.stock) {
            await tx.stockMovement.create({
              data: {
                variantId: v.id,
                actorId,
                type: 'MANUAL_ADJUSTMENT',
                quantityDelta: v.stock - prev.stock,
                previousStock: prev.stock,
                newStock: v.stock,
                note: 'Mahsulot tahririda yangilandi',
              },
            });
          }
        } else {
          const created = await tx.productVariant.create({
            data: {
              productId: id,
              size: v.size,
              color: v.color,
              colorHex: v.colorHex ?? null,
              sku: v.sku,
              stock: v.stock,
              isArchived: v.isArchived,
            },
            select: { id: true, stock: true },
          });
          if (created.stock > 0) {
            await tx.stockMovement.create({
              data: {
                variantId: created.id,
                actorId,
                type: 'INITIAL',
                quantityDelta: created.stock,
                previousStock: 0,
                newStock: created.stock,
                note: "Yangi variant boshlang'ich qoldig'i",
              },
            });
          }
        }
      }
    }
  });

  return getAdminProduct(id);
}

export async function archiveAdminProduct(id: string): Promise<AdminProductDetailDto> {
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');

  await prisma.product.update({
    where: { id },
    data: { status: 'ARCHIVED' },
  });
  return getAdminProduct(id);
}

export async function duplicateAdminProduct(id: string): Promise<AdminProductDetailDto> {
  const source = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      variants: { where: { isArchived: false } },
    },
  });
  if (!source) throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');

  const newSlug = await generateUniqueSlug(source.slug);

  const variantCreates: Array<{
    size: string;
    color: string;
    colorHex: string | null;
    sku: string;
    stock: number;
    isArchived: boolean;
  }> = [];

  for (const v of source.variants) {
    const newSku = await generateUniqueSku(v.sku);
    variantCreates.push({
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: newSku,
      stock: 0,
      isArchived: false,
    });
  }

  const copy = await prisma.product.create({
    data: {
      name: `${source.name.slice(0, 192)} (nusxa)`,
      slug: newSlug,
      description: source.description,
      price: source.price,
      discountPrice: source.discountPrice,
      categoryId: source.categoryId,
      audience: source.audience,
      status: 'DRAFT',
      sizeGuide: source.sizeGuide ? (source.sizeGuide as Prisma.InputJsonValue) : Prisma.JsonNull,
      images: {
        create: source.images.map((img) => ({
          url: img.url,
          publicId: img.publicId,
          color: img.color,
          altText: img.altText,
          isMain: img.isMain,
          sortOrder: img.sortOrder,
        })),
      },
      variants: { create: variantCreates },
    },
    select: { id: true },
  });

  return getAdminProduct(copy.id);
}

export async function deleteOrArchiveAdminProduct(
  id: string,
): Promise<{ archived: boolean; deleted: boolean }> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: {
        select: {
          id: true,
          _count: { select: { orderItems: true } },
        },
      },
    },
  });
  if (!product) throw Errors.notFound('PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');

  const inOrders = product.variants.some((v) => v._count.orderItems > 0);
  if (inOrders) {
    await prisma.product.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
    return { archived: true, deleted: false };
  }

  await prisma.$transaction(async (tx) => {
    const variantIds = product.variants.map((v) => v.id);
    if (variantIds.length > 0) {
      await tx.stockMovement.deleteMany({ where: { variantId: { in: variantIds } } });
    }
    await tx.product.delete({ where: { id } });
  });

  return { archived: false, deleted: true };
}
