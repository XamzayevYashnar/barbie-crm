import { useState } from 'react';
import { LogOut, Menu, ShieldCheck, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { t } from '../../i18n';
import { cn } from '../../lib/cn';
import { Button, buttonVariants, Drawer, useToast } from '../ui';

export function Header() {
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    toast.info(t.auth.logoutSuccess);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'text-sm font-medium transition-colors hover:text-dark',
      isActive ? 'text-dark underline underline-offset-4 decoration-soft-pink decoration-2' : 'text-gray-text',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-light-pink bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="font-heading text-xl font-semibold tracking-tight text-dark whitespace-nowrap"
        >
          {t.brand.name}
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Asosiy menyu" className="hidden md:flex items-center gap-6">
          <NavLink to="/" end className={navLinkClass}>
            {t.nav.home}
          </NavLink>
          {user && (
            <NavLink to="/profile" className={navLinkClass}>
              {t.nav.profile}
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              {t.nav.admin}
            </NavLink>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              <Link to="/profile" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.fullName}</span>
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t.nav.logout}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                {t.nav.login}
              </Link>
              <Link to="/register" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                {t.nav.register}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={t.nav.menu}
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink transition-colors cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile drawer */}
      <Drawer isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={t.brand.name}>
        <nav className="flex flex-col gap-1.5" aria-label="Mobil menyu">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
          >
            {t.nav.home}
          </Link>

          {user ? (
            <>
              <Link
                to="/profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                {t.nav.profile}
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {t.nav.admin}
                </Link>
              )}
              <div className="my-3 border-t border-light-pink" />
              <p className="px-3.5 text-xs text-gray-text truncate">{user.email}</p>
              <Button variant="outline" fullWidth className="mt-2" onClick={handleLogout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t.nav.logout}
              </Button>
            </>
          ) : (
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className={buttonVariants({ variant: 'outline', fullWidth: true })}
              >
                {t.nav.login}
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className={buttonVariants({ variant: 'primary', fullWidth: true })}
              >
                {t.nav.register}
              </Link>
            </div>
          )}
        </nav>
      </Drawer>
    </header>
  );
}
