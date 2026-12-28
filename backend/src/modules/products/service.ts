import type {
  ColorFacetDto,
  CreatedReviewDto,
  CreateReviewInput,
  HomeProductsDto,
  ProductCardDto,
  PublicProductDetailDto,
  PublicProductsDataDto,
  PublicProductsQuery,
  PublicReviewDto,
  PublicReviewsDataDto,
  PublicReviewsQuery,
  ReviewSummaryDto,
  ShopFacetsDto,
  SizeGuideDto,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/errors.js';

const SIZE_ORDER = new Map<string, number>([
  ['XXS', 1],
  ['XS', 2],
  ['S', 3],
  ['M', 4],
  ['L', 5],
  ['XL', 6],
  ['XXL', 7],
  ['XXXL', 8],
  ['ONE', 9],
]);

function compareSizes(a: string, b: string): number {
  const rankA = SIZE_ORDER.get(a.toUpperCase());
  const rankB = SIZE_ORDER.get(b.toUpperCase());
  if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
  if (rankA !== undefined) return -1;
  if (rankB !== undefined) return 1;
  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
  return a.localeCompare(b, 'uz');
}

function parseSizeGuide(raw: unknown): SizeGuideDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { unit?: unknown; rows?: unknown };
  if (obj.unit !== 'cm' || !Array.isArray(obj.rows)) return null;
  const rows = obj.rows
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r) => ({
      size: typeof r.size === 'string' ? r.size : '',
      chest: typeof r.chest === 'string' ? r.chest : undefined,
      waist: typeof r.waist === 'string' ? r.waist : undefined,
      hips: typeof r.hips === 'string' ? r.hips : undefined,
      length: typeof r.length === 'string' ? r.length : undefined,
    }))
    .filter((r) => r.size.length > 0);
  if (rows.length === 0) return null;
  return { unit: 'cm', rows };
}

const cardInclude = {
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
} satisfies Prisma.ProductInclude;

type ProductCardRow = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

function mapProductCard(row: ProductCardRow, badge: string | null = null): ProductCardDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    price: row.price,
    discountPrice: row.discountPrice,
    imageUrl: row.images[0]?.url ?? null,
    categoryName: row.category.name,
    badge,
    inStock: row.variants.some((v) => v.stock > 0),
  };
}

async function fetchOrderedCardsByIds(
  ids: string[],
  badge: string | null = null,
): Promise<ProductCardDto[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: {
      id: { in: ids },
      status: 'PUBLISHED',
      category: { isActive: true },
    },
    include: cardInclude,
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const result: ProductCardDto[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (row) result.push(mapProductCard(row, badge));
  }
  return result;
}

async function getShopFacets(): Promise<ShopFacetsDto> {
  const variants = await prisma.productVariant.findMany({
    where: {
      isArchived: false,
      product: {
        status: 'PUBLISHED',
        category: { isActive: true },
      },
    },
    select: {
      size: true,
      color: true,
      colorHex: true,
    },
    distinct: ['size', 'color'],
  });

  const sizesSet = new Set<string>();
  const colorsMap = new Map<string, ColorFacetDto>();

  for (const v of variants) {
    if (v.size) sizesSet.add(v.size);
    const colorKey = v.color.toLowerCase();
    const existing = colorsMap.get(colorKey);
    if (!existing) {
      colorsMap.set(colorKey, { name: v.color, hex: v.colorHex ?? null });
    } else if (!existing.hex && v.colorHex) {
      existing.hex = v.colorHex;
    }
  }

  return {
    sizes: Array.from(sizesSet).sort(compareSizes),
    colors: Array.from(colorsMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'uz')),
  };
}

export async function listPublicProducts(
  query: PublicProductsQuery,
): Promise<{ data: PublicProductsDataDto; meta: { page: number; limit: number; total: number } }> {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p.status = 'PUBLISHED'`,
    Prisma.sql`c.is_active = true`,
  ];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      Prisma.sql`(p.name ILIKE ${pattern} OR p.description ILIKE ${pattern} OR c.name ILIKE ${pattern})`,
    );
  }

  if (query.category) {
    conditions.push(Prisma.sql`LOWER(c.slug) = LOWER(${query.category})`);
  }

  if (query.audience) {
    conditions.push(Prisma.sql`p.audience::text = ${query.audience}`);
  }

  // Effective price: discount_price if set, otherwise regular price.
  if (query.minPrice !== undefined) {
    conditions.push(Prisma.sql`COALESCE(p.discount_price, p.price) >= ${query.minPrice}`);
  }

  if (query.maxPrice !== undefined) {
    conditions.push(Prisma.sql`COALESCE(p.discount_price, p.price) <= ${query.maxPrice}`);
  }

  if (query.discount === true) {
    conditions.push(Prisma.sql`p.discount_price IS NOT NULL AND p.discount_price < p.price`);
  } else if (query.discount === false) {
    conditions.push(Prisma.sql`(p.discount_price IS NULL OR p.discount_price >= p.price)`);
  }

  // Size, color, and stock MUST match the SAME non-archived variant.
  const hasSize = Boolean(query.size);
  const hasColor = Boolean(query.color);

  if (hasSize || hasColor || query.inStock !== undefined) {
    if (query.inStock === false && !hasSize && !hasColor) {
      conditions.push(
        Prisma.sql`NOT EXISTS (
          SELECT 1 FROM product_variants pv
          WHERE pv.product_id = p.id AND pv.is_archived = false AND pv.stock > 0
        )`,
      );
    } else {
      const variantConds: Prisma.Sql[] = [
        Prisma.sql`pv.product_id = p.id`,
        Prisma.sql`pv.is_archived = false`,
      ];
      if (query.size) {
        variantConds.push(Prisma.sql`LOWER(pv.size) = LOWER(${query.size})`);
      }
      if (query.color) {
        variantConds.push(Prisma.sql`LOWER(pv.color) = LOWER(${query.color})`);
      }
      if (query.inStock === true) {
        variantConds.push(Prisma.sql`pv.stock > 0`);
      } else if (query.inStock === false) {
        variantConds.push(Prisma.sql`pv.stock = 0`);
      }

      conditions.push(
        Prisma.sql`EXISTS (SELECT 1 FROM product_variants pv WHERE ${Prisma.join(variantConds, ' AND ')})`,
      );
    }
  }

  const whereClause = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;
  const offset = (query.page - 1) * query.limit;

  let orderByClause: Prisma.Sql;
  let salesJoin = Prisma.empty;

  switch (query.sort) {
    case 'price_asc':
      orderByClause = Prisma.sql`ORDER BY COALESCE(p.discount_price, p.price) ASC, p.created_at DESC, p.id ASC`;
      break;
    case 'price_desc':
      orderByClause = Prisma.sql`ORDER BY COALESCE(p.discount_price, p.price) DESC, p.created_at DESC, p.id ASC`;
      break;
    case 'popular':
      salesJoin = Prisma.sql`
        LEFT JOIN (
          SELECT oi.product_id, SUM(oi.quantity)::int AS units_sold
          FROM order_items oi
          INNER JOIN orders o ON o.id = oi.order_id
          WHERE o.status <> 'CANCELLED'
          GROUP BY oi.product_id
        ) sales ON sales.product_id = p.id
      `;
      orderByClause = Prisma.sql`ORDER BY COALESCE(sales.units_sold, 0) DESC, p.created_at DESC, p.id ASC`;
      break;
    case 'newest':
    default:
      orderByClause = Prisma.sql`ORDER BY p.created_at DESC, p.id ASC`;
      break;
  }

  const [countRows, idRows, facets] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      ${whereClause}
    `),
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT p.id
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      ${salesJoin}
      ${whereClause}
      ${orderByClause}
      LIMIT ${query.limit}
      OFFSET ${offset}
    `),
    getShopFacets(),
  ]);

  const total = Number(countRows[0]?.total ?? 0n);
  const items = await fetchOrderedCardsByIds(idRows.map((r) => r.id));

  return {
    data: { items, facets },
    meta: { page: query.page, limit: query.limit, total },
  };
}

export async function getHomeProducts(): Promise<HomeProductsDto> {
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const [newArrivalRows, bestSellerIds, trendingIds, discountIds] = await Promise.all([
    prisma.product.findMany({
      where: { status: 'PUBLISHED', category: { isActive: true } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 8,
      include: cardInclude,
    }),
    // Best Sellers = most units delivered, all time
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT p.id
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      INNER JOIN products p ON p.id = oi.product_id
      INNER JOIN categories c ON c.id = p.category_id
      WHERE o.status = 'DELIVERED'
        AND p.status = 'PUBLISHED'
        AND c.is_active = true
      GROUP BY p.id, p.created_at
      ORDER BY SUM(oi.quantity)::int DESC, p.created_at DESC
      LIMIT 8
    `),
    // Trending = most units ordered in last 14 days, excluding cancelled orders
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT p.id
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      INNER JOIN products p ON p.id = oi.product_id
      INNER JOIN categories c ON c.id = p.category_id
      WHERE o.status <> 'CANCELLED'
        AND o.created_at >= ${fourteenDaysAgo}
        AND p.status = 'PUBLISHED'
        AND c.is_active = true
      GROUP BY p.id, p.created_at
      ORDER BY SUM(oi.quantity)::int DESC, p.created_at DESC
      LIMIT 8
    `),
    // Discounts = published products with discount_price < price, biggest % off first
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT p.id
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'PUBLISHED'
        AND c.is_active = true
        AND p.discount_price IS NOT NULL
        AND p.price > 0
        AND p.discount_price < p.price
      ORDER BY ((p.price - p.discount_price)::float / p.price::float) DESC, p.created_at DESC
      LIMIT 8
    `),
  ]);

  const [bestSellers, trending, discounts] = await Promise.all([
    fetchOrderedCardsByIds(bestSellerIds.map((r) => r.id)),
    fetchOrderedCardsByIds(trendingIds.map((r) => r.id)),
    fetchOrderedCardsByIds(discountIds.map((r) => r.id)),
  ]);

  return {
    newArrivals: newArrivalRows.map((r) => mapProductCard(r)),
    bestSellers,
    trending,
    discounts,
  };
}

export async function getPublicProductBySlug(slug: string): Promise<PublicProductDetailDto> {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: 'PUBLISHED',
      category: { isActive: true },
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: {
        orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
      variants: {
        where: { isArchived: false },
        orderBy: [{ color: 'asc' }, { size: 'asc' }],
      },
    },
  });

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');
  }

  const [reviewAgg, sameCategoryRows] = await Promise.all([
    prisma.review.aggregate({
      where: { productId: product.id, status: 'APPROVED' },
      _avg: { rating: true },
      _count: { id: true },
    }),
    prisma.product.findMany({
      where: {
        id: { not: product.id },
        status: 'PUBLISHED',
        categoryId: product.categoryId,
        category: { isActive: true },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 4,
      include: cardInclude,
    }),
  ]);

  let relatedRows = sameCategoryRows;
  if (relatedRows.length < 4) {
    const excludeIds = [product.id, ...relatedRows.map((r) => r.id)];
    const extra = await prisma.product.findMany({
      where: {
        id: { notIn: excludeIds },
        status: 'PUBLISHED',
        audience: product.audience,
        category: { isActive: true },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 4 - relatedRows.length,
      include: cardInclude,
    });
    relatedRows = [...relatedRows, ...extra];
  }

  const variants = [...product.variants].sort((a, b) => {
    const colorCmp = a.color.localeCompare(b.color, 'uz');
    if (colorCmp !== 0) return colorCmp;
    return compareSizes(a.size, b.size);
  });

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const reviewSummary: ReviewSummaryDto = {
    averageRating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : 0,
    count: reviewAgg._count.id,
  };

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    discountPrice: product.discountPrice,
    audience: product.audience,
    category: product.category,
    sizeGuide: parseSizeGuide(product.sizeGuide),
    images: product.images.map((img) => ({
      id: img.id,
      url: img.url,
      publicId: img.publicId,
      color: img.color,
      altText: img.altText,
      isMain: img.isMain,
      sortOrder: img.sortOrder,
    })),
    variants: variants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: v.sku,
      stock: v.stock,
      isArchived: v.isArchived,
    })),
    totalStock,
    inStock: totalStock > 0,
    reviewSummary,
    relatedProducts: relatedRows.map((r) => mapProductCard(r)),
  };
}

export async function listPublicProductReviews(
  productId: string,
  query: PublicReviewsQuery,
): Promise<{ data: PublicReviewsDataDto; meta: { page: number; limit: number; total: number } }> {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: 'PUBLISHED',
      category: { isActive: true },
    },
    select: { id: true },
  });

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');
  }

  const skip = (query.page - 1) * query.limit;
  const where = { productId, status: 'APPROVED' as const };

  const [rows, agg] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        user: { select: { fullName: true } },
      },
    }),
    prisma.review.aggregate({
      where,
      _avg: { rating: true },
      _count: { id: true },
    }),
  ]);

  const items: PublicReviewDto[] = rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    authorName: r.user.fullName,
    createdAt: r.createdAt.toISOString(),
  }));

  const total = agg._count.id;
  return {
    data: {
      items,
      summary: {
        averageRating: agg._avg.rating ? Number(agg._avg.rating.toFixed(1)) : 0,
        count: total,
      },
    },
    meta: { page: query.page, limit: query.limit, total },
  };
}

export async function createProductReview(
  userId: string,
  productId: string,
  input: CreateReviewInput,
): Promise<CreatedReviewDto> {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: 'PUBLISHED',
      category: { isActive: true },
    },
    select: { id: true },
  });

  if (!product) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Mahsulot topilmadi');
  }

  const deliveredOrder = await prisma.orderItem.findFirst({
    where: {
      productId,
      order: {
        userId,
        status: 'DELIVERED',
      },
    },
    select: { id: true },
  });

  if (!deliveredOrder) {
    throw new AppError(
      403,
      'REVIEW_REQUIRES_DELIVERY',
      'Fikr qoldirish uchun ushbu mahsulot sizga yetkazib berilgan bo‘lishi kerak',
    );
  }

  const existing = await prisma.review.findUnique({
    where: { userId_productId: { userId, productId } },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      409,
      'REVIEW_ALREADY_EXISTS',
      'Siz ushbu mahsulotga allaqachon fikr qoldirgansiz',
    );
  }

  const created = await prisma.review.create({
    data: {
      userId,
      productId,
      rating: input.rating,
      comment: input.comment,
      status: 'PENDING',
    },
  });

  return {
    id: created.id,
    productId: created.productId,
    rating: created.rating,
    comment: created.comment,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
  };
}
