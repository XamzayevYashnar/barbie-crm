import { useState, type FormEvent } from 'react';
import { formatPrice } from '@bella/shared';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Minus, Plus, RefreshCw, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useCart, type UnifiedCartItem } from '../cart/CartContext';
import { Badge, Button, buttonVariants, Input, Skeleton, useToast } from '../components/ui';
import { formatMessage, t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';
import { loadSavedCoupon, saveCoupon } from '../lib/guestCart';
import { getOptimizedImageUrl } from '../lib/image';
import { quoteOrderApi } from '../lib/shoppingApi';

export function CartPage() {
  const { user } = useAuth();
  const {
    items,
    totalQuantity,
    subtotal,
    hasIssues,
    isLoading,
    mergeFailed,
    isMerging,
    updateQuantity,
    removeItem,
    retryMerge,
  } = useCart();
  const toast = useToast();

  const [couponInput, setCouponInput] = useState(() => loadSavedCoupon());
  const [appliedCouponCode, setAppliedCouponCode] = useState(() => loadSavedCoupon());
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const quoteItems = items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
  const quoteKey = quoteItems.map((i) => `${i.variantId}:${i.quantity}`).sort().join('|');

  const quoteQuery = useQuery({
    queryKey: ['cart-quote', user?.id ?? 'guest', quoteKey, appliedCouponCode],
    queryFn: () =>
      quoteOrderApi({
        items: quoteItems,
        couponCode: appliedCouponCode || undefined,
      }),
    enabled: items.length > 0,
    staleTime: 15_000,
  });

  const handleQtyChange = async (item: UnifiedCartItem, nextQty: number) => {
    setBusyKey(item.key);
    try {
      await updateQuantity(item, nextQty);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemove = async (item: UnifiedCartItem) => {
    setBusyKey(item.key);
    try {
      await removeItem(item);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyCoupon = (e: FormEvent) => {
    e.preventDefault();
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    setAppliedCouponCode(clean);
    saveCoupon(clean);
  };

  const handleRemoveCoupon = () => {
    setCouponInput('');
    setAppliedCouponCode('');
    saveCoupon('');
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-4">
        <Skeleton className="h-9 w-40" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            <Skeleton className="h-28 w-full rounded-[16px]" />
            <Skeleton className="h-28 w-full rounded-[16px]" />
          </div>
          <Skeleton className="h-64 w-full rounded-[16px]" />
        </div>
      </div>
    );
  }

  const quote = quoteQuery.data;
  const displaySubtotal = quote?.subtotal ?? subtotal;
  const discountAmount = quote?.discountAmount ?? 0;
  const deliveryFee = quote?.deliveryFee ?? 0;
  const freeThreshold = quote?.freeDeliveryThreshold ?? 0;
  const total = quote?.total ?? displaySubtotal;
  const remainingForFree =
    freeThreshold > 0 && deliveryFee > 0 ? Math.max(0, freeThreshold - (displaySubtotal - discountAmount)) : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-semibold text-dark">{t.cart.title}</h1>
        {totalQuantity > 0 && (
          <span className="text-sm text-gray-text">
            {formatMessage(t.cart.itemsCount, { count: totalQuantity })}
          </span>
        )}
      </div>

      {mergeFailed && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-warning/40 bg-warning-bg p-4 text-sm text-warning"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.cart.mergeFailedWarning}</span>
          </div>
          <Button variant="outline" size="sm" isLoading={isMerging} onClick={() => void retryMerge()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.cart.retryMergeBtn}
          </Button>
        </div>
      )}

      {!user && items.length > 0 && (
        <div className="mb-5 rounded-[14px] border border-light-pink bg-surface px-4 py-3 text-xs text-gray-text">
          {t.cart.guestHint}
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center rounded-[16px] border border-light-pink bg-surface px-6 py-16 text-center shadow-soft">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-light-pink text-dark">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-dark">{t.cart.emptyTitle}</h2>
          <p className="mt-2 max-w-sm text-sm text-gray-text">{t.cart.emptyDesc}</p>
          <Link to="/shop" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
            {t.cart.goToShop}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          {/* Items list */}
          <div className="space-y-3">
            {items.map((item) => {
              const hasDiscount = item.unitPrice < item.regularPrice;
              const isBusy = busyKey === item.key;

              return (
                <article
                  key={item.key}
                  className="flex gap-3.5 rounded-[16px] border border-light-pink bg-surface p-3.5 sm:p-4 shadow-soft"
                >
                  <Link
                    to={item.productSlug ? `/products/${item.productSlug}` : '/shop'}
                    className="h-28 w-21 shrink-0 overflow-hidden rounded-[12px] bg-light-pink/40"
                  >
                    {item.imageUrl ? (
                      <img
                        src={getOptimizedImageUrl(item.imageUrl, 240)}
                        alt={item.productName}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-gray-text">
                        {t.brand.name}
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={item.productSlug ? `/products/${item.productSlug}` : '/shop'}
                          className="font-medium text-sm sm:text-base text-dark hover:underline line-clamp-2"
                        >
                          {item.productName}
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-gray-text">
                          <span>{item.color}</span>
                          <span>•</span>
                          <span>{item.size}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRemove(item)}
                        aria-label={`${t.cart.remove}: ${item.productName}`}
                        className="rounded-full p-1.5 text-gray-border hover:bg-danger-bg hover:text-danger transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {item.stockIssue && (
                      <p role="alert" className="text-xs font-medium text-danger">
                        {item.stockIssue === 'OUT_OF_STOCK'
                          ? t.cart.stockIssueOut
                          : item.stockIssue === 'INSUFFICIENT_STOCK'
                            ? formatMessage(t.cart.stockIssueInsufficient, {
                                count: item.availableStock,
                              })
                            : t.cart.stockIssueUnavailable}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="inline-flex h-9 items-center rounded-[10px] border border-gray-border/40 bg-cream/50">
                        <button
                          type="button"
                          aria-label="Kamaytirish"
                          disabled={isBusy || item.quantity <= 1}
                          onClick={() => handleQtyChange(item, item.quantity - 1)}
                          className="flex h-full w-8 items-center justify-center text-dark hover:bg-light-pink/60 rounded-l-[10px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[28px] text-center text-xs font-medium text-dark tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Oshirish"
                          disabled={
                            isBusy ||
                            item.stockIssue === 'UNAVAILABLE' ||
                            item.quantity >= item.availableStock
                          }
                          onClick={() => handleQtyChange(item, item.quantity + 1)}
                          className="flex h-full w-8 items-center justify-center text-dark hover:bg-light-pink/60 rounded-r-[10px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-dark">
                          {formatPrice(item.lineTotal)}
                        </p>
                        {hasDiscount && (
                          <p className="text-xs text-gray-text line-through">
                            {formatPrice(item.regularPrice * item.quantity)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Summary card */}
          <aside className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft space-y-4">
            {/* Coupon form */}
            <div>
              <label htmlFor="cart-coupon" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-dark">
                <Tag className="h-4 w-4 text-gray-border" aria-hidden="true" />
                {t.cart.couponLabel}
              </label>
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <Input
                  id="cart-coupon"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder={t.cart.couponPlaceholder}
                  className="h-10 font-mono text-xs uppercase"
                />
                <Button type="submit" variant="secondary" size="sm" className="h-10 shrink-0">
                  {t.cart.applyCoupon}
                </Button>
              </form>

              {quote?.coupon && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Badge variant="success">
                    {formatMessage(t.cart.couponApplied, {
                      code: quote.coupon.code,
                      percent: quote.coupon.discountPercent,
                    })}
                  </Badge>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    aria-label={t.cart.removeCoupon}
                    className="rounded-full p-1 text-gray-border hover:bg-cream hover:text-dark cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {quote?.couponError && appliedCouponCode && (
                <p role="alert" className="mt-2 text-xs text-danger">
                  {quote.couponError.message}
                </p>
              )}
            </div>

            <div className="border-t border-light-pink pt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-gray-text">
                <span>{t.cart.subtotal}</span>
                <span className="tabular-nums text-dark">{formatPrice(displaySubtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-success">
                  <span>{t.cart.discount}</span>
                  <span className="tabular-nums">-{formatPrice(discountAmount)}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-gray-text">
                <span>{t.cart.deliveryFee}</span>
                <span className="tabular-nums text-dark">
                  {deliveryFee === 0 ? t.cart.freeDelivery : formatPrice(deliveryFee)}
                </span>
              </div>

              {remainingForFree > 0 && (
                <p className="rounded-[10px] bg-cream px-3 py-2 text-xs text-gray-text">
                  {formatMessage(t.cart.freeDeliveryHint, {
                    amount: formatPrice(remainingForFree),
                  })}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-light-pink pt-3 text-base font-semibold text-dark">
                <span>{t.cart.total}</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </div>
            </div>

            {hasIssues && (
              <p role="alert" className="rounded-[10px] bg-danger-bg px-3 py-2 text-xs text-danger">
                {t.cart.fixIssuesHint}
              </p>
            )}

            {user ? (
              hasIssues ? (
                <Button fullWidth size="lg" disabled>
                  {t.cart.checkoutBtn}
                </Button>
              ) : (
                <Link
                  to="/checkout"
                  className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
                >
                  {t.cart.checkoutBtn}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )
            ) : (
              <Link
                to="/login?next=/checkout"
                className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
              >
                {t.cart.loginToCheckout}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
