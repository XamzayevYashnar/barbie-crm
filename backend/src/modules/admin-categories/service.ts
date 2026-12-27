import type {
  AdminCategoryDto,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { Errors } from '../../utils/errors.js';

export interface ListCategoriesQuery {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
}

function toDto(row: {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  imageId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count: { products: number };
}): AdminCategoryDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    imageUrl: row.imageUrl,
    imageId: row.imageId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    productsCount: row._count.products,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminCategories(query: ListCategoriesQuery) {
  const where = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as const } },
            { slug: { contains: query.search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    prisma.category.findMany({
      where,
      include: { _count: { select: { products: true } } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
    prisma.category.count({ where }),
  ]);

  return {
    items: rows.map(toDto),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminCategory(id: string): Promise<AdminCategoryDto> {
  const row = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!row) throw Errors.notFound('CATEGORY_NOT_FOUND', 'Kategoriya topilmadi');
  return toDto(row);
}

export async function createAdminCategory(input: CreateCategoryInput): Promise<AdminCategoryDto> {
  const existing = await prisma.category.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (existing) {
    throw Errors.conflict('SLUG_EXISTS', 'Bu slug bilan kategoriya allaqachon mavjud');
  }

  const row = await prisma.category.create({
    data: {
      name: input.name,
      slug: input.slug,
      imageUrl: input.imageUrl ?? null,
      imageId: input.imageId ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    },
    include: { _count: { select: { products: true } } },
  });
  return toDto(row);
}

export async function updateAdminCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<AdminCategoryDto> {
  const current = await prisma.category.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!current) throw Errors.notFound('CATEGORY_NOT_FOUND', 'Kategoriya topilmadi');

  if (input.slug && input.slug !== current.slug) {
    const conflict = await prisma.category.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (conflict) {
      throw Errors.conflict('SLUG_EXISTS', 'Bu slug bilan kategoriya allaqachon mavjud');
    }
  }

  const row = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.imageId !== undefined ? { imageId: input.imageId } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: { _count: { select: { products: true } } },
  });
  return toDto(row);
}

export async function deleteAdminCategory(id: string): Promise<void> {
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!category) throw Errors.notFound('CATEGORY_NOT_FOUND', 'Kategoriya topilmadi');

  // Section 4: A category with products cannot be deleted until they are moved.
  if (category._count.products > 0) {
    throw Errors.conflict(
      'CATEGORY_HAS_PRODUCTS',
      "Bu kategoriyada mahsulotlar mavjud. Avval ularni boshqa kategoriyaga ko'chiring",
    );
  }

  await prisma.category.delete({ where: { id } });
}
