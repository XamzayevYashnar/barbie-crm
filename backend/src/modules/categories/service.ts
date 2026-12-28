import type { PublicCategoryDto } from '@bella/shared';
import { prisma } from '../../config/db.js';

export async function listPublicCategories(): Promise<PublicCategoryDto[]> {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          products: {
            where: { status: 'PUBLISHED' },
          },
        },
      },
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    imageUrl: cat.imageUrl,
    sortOrder: cat.sortOrder,
    productsCount: cat._count.products,
  }));
}
