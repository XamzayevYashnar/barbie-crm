import type { ApiSuccessResponse } from '@bella/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock, FolderTree, Package, ShoppingBag, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton, buttonVariants } from '../components/ui';
import { t } from '../i18n';
import { api, getApiErrorMessage } from '../lib/api';

interface AdminDashboardOverview {
  usersCount: number;
  productsCount: number;
  categoriesCount: number;
  ordersCount: number;
  pendingOrdersCount: number;
}

export function AdminHomePage() {
  const query = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminDashboardOverview>>('/admin/dashboard');
      return res.data.data;
    },
  });

  const stats = [
    { label: t.admin.users, value: query.data?.usersCount, icon: Users },
    { label: t.admin.products, value: query.data?.productsCount, icon: Package },
    { label: t.admin.categories, value: query.data?.categoriesCount, icon: FolderTree },
    { label: t.admin.orders, value: query.data?.ordersCount, icon: ShoppingBag },
    { label: t.admin.pendingOrders, value: query.data?.pendingOrdersCount, icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-dark">{t.admin.title}</h1>
          <p className="mt-1 text-sm text-gray-text">{t.admin.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/categories" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            {t.admin.navCategories}
          </Link>
          <Link to="/admin/products" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
            {t.admin.navProducts}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-danger/30 bg-danger-bg p-5 text-sm text-danger"
        >
          {getApiErrorMessage(query.error, t.common.unexpectedError)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-[16px] bg-surface p-5 shadow-soft border border-light-pink"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-text">{stat.label}</span>
                  <Icon className="h-4 w-4 text-gray-border" aria-hidden="true" />
                </div>
                {query.isLoading ? (
                  <Skeleton className="mt-3 h-8 w-16" />
                ) : (
                  <p className="mt-2 font-heading text-3xl font-semibold text-dark tabular-nums">
                    {stat.value ?? 0}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
