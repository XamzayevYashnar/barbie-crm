import { useState, type FormEvent } from 'react';
import { Heart, LogOut, Menu, Search, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useCart } from '../../cart/CartContext';
import { t } from '../../i18n';
import { cn } from '../../lib/cn';
import { Button, buttonVariants, Drawer, useToast } from '../ui';

export function Header() {
  const { user, isAdmin, logout } = useAuth();
  const { totalQuantity } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    toast.info(t.auth.logoutSuccess);
    navigate('/');
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    setMenuOpen(false);
    if (trimmed) {
      navigate(`/shop?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/shop');
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'text-sm font-medium transition-colors hover:text-dark whitespace-nowrap',
      isActive
        ? 'text-dark underline underline-offset-4 decoration-soft-pink decoration-2'
        : 'text-gray-text',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-light-pink bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="font-heading text-xl font-semibold tracking-tight text-dark whitespace-nowrap shrink-0"
        >
          {t.brand.name}
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Asosiy menyu" className="hidden md:flex items-center gap-6">
          <NavLink to="/" end className={navLinkClass}>
            {t.nav.home}
          </NavLink>
          <NavLink to="/shop" className={navLinkClass}>
            {t.nav.shop}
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

        {/* Desktop search */}
        <form
          onSubmit={handleSearch}
          role="search"
          className="hidden lg:flex items-center relative w-64 shrink-0"
        >
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-gray-border"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={t.shop.searchPlaceholder}
            aria-label={t.shop.searchPlaceholder}
            className="h-9 w-full rounded-full border border-light-pink bg-cream/70 pl-9 pr-3 text-sm text-dark placeholder:text-gray-text focus:border-soft-pink focus:bg-surface focus:outline-none transition-colors"
          />
        </form>

        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <Link
            to={user ? '/wishlist' : '/login'}
            aria-label={t.nav.wishlist}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink/70 transition-colors"
          >
            <Heart className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
          <Link
            to="/cart"
            aria-label={t.nav.cart}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink/70 transition-colors"
          >
            <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
            {totalQuantity > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-dark px-1 text-[10px] font-semibold text-surface tabular-nums">
                {totalQuantity > 99 ? '99+' : totalQuantity}
              </span>
            )}
          </Link>
          {user ? (
            <>
              <Link to="/profile" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{user.fullName}</span>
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

        {/* Mobile actions */}
        <div className="flex md:hidden items-center gap-0.5 shrink-0">
          <Link
            to="/shop"
            aria-label={t.shop.searchPlaceholder}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink transition-colors"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link
            to="/cart"
            aria-label={t.nav.cart}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink transition-colors"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {totalQuantity > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-dark px-1 text-[10px] font-semibold text-surface tabular-nums">
                {totalQuantity > 99 ? '99+' : totalQuantity}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t.nav.menu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-dark hover:bg-light-pink transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <Drawer isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={t.brand.name}>
        <form onSubmit={handleSearch} role="search" className="mb-4 relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-border"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={t.shop.searchPlaceholder}
            aria-label={t.shop.searchPlaceholder}
            className="h-11 w-full rounded-[12px] border border-gray-border/50 bg-cream/60 pl-9 pr-3 text-sm text-dark placeholder:text-gray-text focus:border-dark focus:bg-surface focus:outline-none"
          />
        </form>

        <nav className="flex flex-col gap-1.5" aria-label="Mobil menyu">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
          >
            {t.nav.home}
          </Link>
          <Link
            to="/shop"
            onClick={() => setMenuOpen(false)}
            className="rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
          >
            {t.nav.shop}
          </Link>
          <Link
            to="/cart"
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {t.nav.cart}
            </span>
            {totalQuantity > 0 && (
              <span className="rounded-full bg-dark px-2 py-0.5 text-xs font-semibold text-surface tabular-nums">
                {totalQuantity}
              </span>
            )}
          </Link>
          {user && (
            <Link
              to="/wishlist"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 rounded-[12px] px-3.5 py-2.5 text-sm font-medium text-dark hover:bg-light-pink/70"
            >
              <Heart className="h-4 w-4" aria-hidden="true" />
              {t.nav.wishlist}
            </Link>
          )}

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
