import { prisma } from '../../config/db.js';

export async function getAdminOverview() {
  const [usersCount, productsCount, categoriesCount, ordersCount, pendingOrdersCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.product.count({ where: { status: { not: 'ARCHIVED' } } }),
      prisma.category.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: 'PENDING' } }),
    ]);

  return {
    usersCount,
    productsCount,
    categoriesCount,
    ordersCount,
    pendingOrdersCount,
  };
}
