import type { UserRole } from '@bella/shared';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { t } from '../i18n';
import { buttonVariants, Skeleton } from '../components/ui';
import { useAuth } from './AuthContext';

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-[16px]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-20 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-bg text-danger">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold text-dark">{t.admin.forbiddenTitle}</h1>
        <p className="mt-2 text-sm text-gray-text">{t.admin.forbiddenDesc}</p>
        <Link to="/" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
          {t.admin.goHome}
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
