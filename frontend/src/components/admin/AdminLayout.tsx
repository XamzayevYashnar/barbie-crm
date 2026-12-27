import { ArrowLeft, FolderTree, LayoutDashboard, Package } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { t } from '../../i18n';
import { cn } from '../../lib/cn';

const adminNavItems = [
  { to: '/admin', label: t.admin.navDashboard, icon: LayoutDashboard, end: true },
  { to: '/admin/categories', label: t.admin.navCategories, icon: FolderTree, end: false },
  { to: '/admin/products', label: t.admin.navProducts, icon: Package, end: false },
] as const;

export function AdminLayout() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Mobile / tablet admin nav */}
      <nav
        aria-label={t.admin.menuLabel}
        className="mb-6 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-[12px] px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-soft-pink text-dark shadow-soft'
                    : 'bg-surface text-gray-text border border-light-pink hover:text-dark',
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="flex flex-col lg:flex-row lg:items-start lg:gap-8">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col rounded-[16px] bg-surface p-4 shadow-soft border border-light-pink">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-text">
            {t.admin.menuLabel}
          </p>
          <nav aria-label={t.admin.menuLabel} className="flex flex-col gap-1">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-soft-pink text-dark shadow-soft'
                        : 'text-gray-text hover:bg-cream hover:text-dark',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="my-3 border-t border-light-pink" />

          <Link
            to="/"
            className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-sm font-medium text-gray-text hover:bg-cream hover:text-dark transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.admin.backToStore}
          </Link>
        </aside>

        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
