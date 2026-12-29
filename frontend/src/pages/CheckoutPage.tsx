import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  createOrderSchema,
  formatPrice,
  UZBEKISTAN_REGIONS,
  type AddressDto,
  type ApiSuccessResponse,
  type PaymentMethod,
} from '@bella/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Banknote, Building2, RefreshCw, Tag, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { Badge, Button, buttonVariants, Input, Select, Skeleton, useToast } from '../components/ui';
import { formatMessage, t } from '../i18n';
import { api, getApiErrorCode, getApiErrorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import { loadSavedCoupon, saveCoupon } from '../lib/guestCart';
import { getOptimizedImageUrl } from '../lib/image';
import { createOrderApi, fetchPaymentDetails, quoteOrderApi } from '../lib/shoppingApi';
import axios from 'axios';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, isLoading: cartLoading, mergeFailed, isMerging, retryMerge, refreshCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [recipientPhone, setRecipientPhone] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [street, setStreet] = useState<string | null>(null);
  const [customerNote, setCustomerNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH_ON_DELIVERY');
  const [couponInput, setCouponInput] = useState(() => loadSavedCoupon());
  const [appliedCouponCode, setAppliedCouponCode] = useState(() => loadSavedCoupon());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [totalChangedNotice, setTotalChangedNotice] = useState<{
    oldTotal: number;
    newTotal: number;
  } | null>(null);

  // Keep a stable Idempotency-Key per logical checkout attempt so double-clicks
  // and network retries never create duplicate orders.
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const addressesQuery = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AddressDto[]>>('/me/addresses');
      return res.data.data;
    },
  });

  const paymentQuery = useQuery({
    queryKey: ['orders', 'payment-details'],
    queryFn: fetchPaymentDetails,
    staleTime: 5 * 60 * 1000,
  });

  const quoteItems = useMemo(
    () => items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    [items],
  );
  const quoteKey = useMemo(
    () => quoteItems.map((i) => `${i.variantId}:${i.quantity}`).sort().join('|'),
    [quoteItems],
  );

  const quoteQuery = useQuery({
    queryKey: ['checkout-quote', quoteKey, appliedCouponCode],
    queryFn: () =>
      quoteOrderApi({
        items: quoteItems,
        couponCode: appliedCouponCode || undefined,
      }),
    enabled: items.length > 0,
    staleTime: 0,
  });

  // Derive default address values cleanly without synchronous setState in effects.
  const defaultAddress = useMemo(() => {
    const list = addressesQuery.data;
    if (!list || list.length === 0) return null;
    return list.find((a) => a.isDefault) ?? list[0] ?? null;
  }, [addressesQuery.data]);

  const effectiveAddressId = selectedAddressId ?? defaultAddress?.id ?? 'new';
  const effectiveRecipientName = recipientName ?? defaultAddress?.recipientName ?? user?.fullName ?? '';
  const effectiveRecipientPhone = recipientPhone ?? defaultAddress?.phone ?? user?.phone ?? '';
  const effectiveRegion = region ?? defaultAddress?.region ?? UZBEKISTAN_REGIONS[0];
  const effectiveCity = city ?? defaultAddress?.city ?? '';
  const effectiveStreet = street ?? defaultAddress?.street ?? '';

  const handleSelectAddress = (addrId: string) => {
    setSelectedAddressId(addrId);
    if (addrId === 'new') {
      setRecipientName(user?.fullName ?? '');
      setRecipientPhone(user?.phone ?? '');
      setRegion(UZBEKISTAN_REGIONS[0]);
      setCity('');
      setStreet('');
      return;
    }
    const found = addressesQuery.data?.find((a) => a.id === addrId);
    if (found) {
      setRecipientName(found.recipientName);
      setRecipientPhone(found.phone);
      setRegion(found.region);
      setCity(found.city);
      setStreet(found.street);
    }
  };

  const orderMutation = useMutation({
    mutationFn: async () => {
      const quote = quoteQuery.data;
      if (!quote) {
        throw new Error(t.common.unexpectedError);
      }

      const payload = {
        items: quoteItems,
        couponCode: quote.coupon ? quote.coupon.code : undefined,
        paymentMethod,
        recipientName: effectiveRecipientName,
        recipientPhone: effectiveRecipientPhone,
        region: effectiveRegion,
        city: effectiveCity,
        street: effectiveStreet,
        customerNote: customerNote.trim() || undefined,
        expectedTotal: quote.total,
        clearCart: true,
      };

      const signature = JSON.stringify(payload);
      if (!idempotencyRef.current || idempotencyRef.current.signature !== signature) {
        idempotencyRef.current = {
          signature,
          key: generateIdempotencyKey(),
        };
      }

      return createOrderApi(payload, idempotencyRef.current.key);
    },
    onSuccess: async (order) => {
      idempotencyRef.current = null;
      saveCoupon('');
      setTotalChangedNotice(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['cart'] }),
        qc.invalidateQueries({ queryKey: ['orders'] }),
        refreshCart(),
      ]);
      toast.success(t.checkout.orderCreatedToast);
      navigate(`/orders/${order.id}`, { replace: true });
    },
    onError: async (err) => {
      const code = getApiErrorCode(err);
      if (code === 'TOTAL_CHANGED' && axios.isAxiosError(err)) {
        // Never retry silently — refresh quote, invalidate idempotency key, and ask user to re-confirm.
        idempotencyRef.current = null;
        const details = (err.response?.data?.error?.details ?? []) as Array<{
          field: string;
          message: string;
        }>;
        const oldVal = Number(details.find((d) => d.field === 'expectedTotal')?.message ?? 0);
        const newVal = Number(details.find((d) => d.field === 'currentTotal')?.message ?? 0);
        setTotalChangedNotice({ oldTotal: oldVal, newTotal: newVal });
        await quoteQuery.refetch();
        toast.error(t.checkout.totalChangedTitle);
        return;
      }
      if (code === 'OUT_OF_STOCK' || code === 'PRODUCT_UNAVAILABLE') {
        idempotencyRef.current = null;
        await Promise.all([refreshCart(), quoteQuery.refetch()]);
      }
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setTotalChangedNotice(null);

    if (!quoteQuery.data || quoteQuery.data.hasStockIssues) {
      toast.error(t.cart.fixIssuesHint);
      return;
    }

    const candidate = {
      items: quoteItems,
      couponCode: quoteQuery.data.coupon?.code,
      paymentMethod,
      recipientName: effectiveRecipientName,
      recipientPhone: effectiveRecipientPhone,
      region: effectiveRegion,
      city: effectiveCity,
      street: effectiveStreet,
      customerNote,
      expectedTotal: quoteQuery.data.total,
      clearCart: true,
    };

    const parsed = createOrderSchema.safeParse(candidate);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      toast.error(parsed.error.issues[0]?.message ?? t.common.errorTitle);
      return;
    }

    orderMutation.mutate();
  };

  if (cartLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-96 w-full rounded-[16px]" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-dark">{t.cart.emptyTitle}</h1>
        <p className="mt-2 text-sm text-gray-text">{t.checkout.emptyCartDesc}</p>
        <Link to="/shop" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
          {t.cart.goToShop}
        </Link>
      </div>
    );
  }

  const quote = quoteQuery.data;
  const bankDetails = paymentQuery.data?.bankTransferDetails ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Link
        to="/cart"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-gray-text hover:text-dark"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t.checkout.backToCart}
      </Link>
      <h1 className="text-3xl font-semibold text-dark">{t.checkout.title}</h1>
      <p className="mt-1 mb-6 text-sm text-gray-text">{t.checkout.subtitle}</p>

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

      {totalChangedNotice && (
        <div
          role="alert"
          className="mb-5 rounded-[16px] border border-warning/40 bg-warning-bg p-4 text-sm text-warning space-y-1"
        >
          <p className="font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t.checkout.totalChangedTitle}
          </p>
          <p>
            {formatMessage(t.checkout.totalChangedDesc, {
              oldTotal: formatPrice(totalChangedNotice.oldTotal),
              newTotal: formatPrice(totalChangedNotice.newTotal),
            })}
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:items-start"
        noValidate
      >
        <div className="space-y-6">
          {/* Shipping details */}
          <section className="rounded-[16px] border border-light-pink bg-surface p-5 sm:p-6 shadow-soft space-y-4">
            <h2 className="text-xl font-semibold text-dark">{t.checkout.shippingTitle}</h2>

            {addressesQuery.data && addressesQuery.data.length > 0 && (
              <Select
                label={t.checkout.savedAddressesLabel}
                value={effectiveAddressId}
                onChange={(e) => handleSelectAddress(e.target.value)}
                options={[
                  ...addressesQuery.data.map((a) => ({
                    value: a.id,
                    label: `${a.label || a.recipientName} — ${a.region}, ${a.city}`,
                  })),
                  { value: 'new', label: t.checkout.newAddressOption },
                ]}
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label={t.checkout.recipientName}
                required
                value={effectiveRecipientName}
                error={fieldErrors.recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
              <Input
                label={t.checkout.phone}
                required
                placeholder={t.auth.phonePlaceholder}
                value={effectiveRecipientPhone}
                error={fieldErrors.recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={t.checkout.region}
                required
                value={effectiveRegion}
                error={fieldErrors.region}
                onChange={(e) => setRegion(e.target.value)}
                options={UZBEKISTAN_REGIONS.map((r) => ({ value: r, label: r }))}
              />
              <Input
                label={t.checkout.city}
                required
                value={effectiveCity}
                error={fieldErrors.city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <Input
              label={t.checkout.street}
              required
              value={effectiveStreet}
              error={fieldErrors.street}
              onChange={(e) => setStreet(e.target.value)}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="order-note" className="text-sm font-medium text-dark">
                {t.checkout.noteLabel}{' '}
                <span className="text-gray-text font-normal">({t.common.optional})</span>
              </label>
              <textarea
                id="order-note"
                rows={3}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder={t.checkout.notePlaceholder}
                className="w-full rounded-[12px] border border-gray-border/50 bg-surface px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-text/70 focus:border-dark focus:outline-none"
              />
            </div>
          </section>

          {/* Payment method */}
          <section className="rounded-[16px] border border-light-pink bg-surface p-5 sm:p-6 shadow-soft space-y-4">
            <h2 className="text-xl font-semibold text-dark">{t.checkout.paymentTitle}</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH_ON_DELIVERY')}
                className={cn(
                  'flex flex-col items-start gap-1.5 rounded-[14px] border p-4 text-left transition-colors cursor-pointer',
                  paymentMethod === 'CASH_ON_DELIVERY'
                    ? 'border-dark bg-light-pink/40'
                    : 'border-light-pink bg-surface hover:border-gray-border',
                )}
              >
                <Banknote className="h-5 w-5 text-dark" aria-hidden="true" />
                <span className="text-sm font-semibold text-dark">{t.checkout.paymentCod}</span>
                <span className="text-xs text-gray-text">{t.checkout.paymentCodDesc}</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('BANK_TRANSFER')}
                className={cn(
                  'flex flex-col items-start gap-1.5 rounded-[14px] border p-4 text-left transition-colors cursor-pointer',
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'border-dark bg-light-pink/40'
                    : 'border-light-pink bg-surface hover:border-gray-border',
                )}
              >
                <Building2 className="h-5 w-5 text-dark" aria-hidden="true" />
                <span className="text-sm font-semibold text-dark">{t.checkout.paymentBank}</span>
                <span className="text-xs text-gray-text">{t.checkout.paymentBankDesc}</span>
              </button>
            </div>

            {paymentMethod === 'BANK_TRANSFER' && bankDetails && (
              <div className="rounded-[12px] border border-light-pink bg-cream/70 p-4 text-sm space-y-1">
                <p>
                  <span className="text-gray-text">{t.checkout.bankLabel}:</span>{' '}
                  <strong className="text-dark">{bankDetails.bankName}</strong>
                </p>
                <p>
                  <span className="text-gray-text">{t.checkout.cardLabel}:</span>{' '}
                  <strong className="font-mono text-dark">{bankDetails.cardNumber}</strong>
                </p>
                <p>
                  <span className="text-gray-text">{t.checkout.holderLabel}:</span>{' '}
                  <strong className="text-dark">{bankDetails.holderName}</strong>
                </p>
                {bankDetails.note && (
                  <p className="text-xs text-gray-text pt-1">{bankDetails.note}</p>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft space-y-4">
          <h2 className="text-xl font-semibold text-dark">{t.checkout.summaryTitle}</h2>

          <div className="divide-y divide-light-pink/70 max-h-72 overflow-y-auto pr-1">
            {(quote?.items ?? items).map((item) => (
              <div key={item.variantId} className="flex items-center gap-3 py-2.5 first:pt-0">
                <div className="h-14 w-11 shrink-0 overflow-hidden rounded-[8px] bg-light-pink/40">
                  {item.imageUrl ? (
                    <img
                      src={getOptimizedImageUrl(item.imageUrl, 120)}
                      alt={item.productName}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-dark truncate">{item.productName}</p>
                  <p className="text-[11px] text-gray-text">
                    {item.color} / {item.size} × {item.quantity}
                  </p>
                  {item.stockIssue && (
                    <p className="text-[11px] text-danger">
                      {item.stockIssue === 'OUT_OF_STOCK'
                        ? t.cart.stockIssueOut
                        : item.stockIssue === 'INSUFFICIENT_STOCK'
                          ? formatMessage(t.cart.stockIssueInsufficient, {
                              count: item.availableStock,
                            })
                          : t.cart.stockIssueUnavailable}
                    </p>
                  )}
                </div>
                <span className="text-xs font-semibold text-dark tabular-nums whitespace-nowrap">
                  {formatPrice(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon */}
          <div className="border-t border-light-pink pt-3">
            <label htmlFor="checkout-coupon" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-dark">
              <Tag className="h-3.5 w-3.5 text-gray-border" aria-hidden="true" />
              {t.cart.couponLabel}
            </label>
            <div className="flex gap-2">
              <Input
                id="checkout-coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder={t.cart.couponPlaceholder}
                className="h-9 font-mono text-xs uppercase"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9 shrink-0"
                onClick={() => {
                  const clean = couponInput.trim().toUpperCase();
                  setAppliedCouponCode(clean);
                  saveCoupon(clean);
                }}
              >
                {t.cart.applyCoupon}
              </Button>
            </div>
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
                  onClick={() => {
                    setCouponInput('');
                    setAppliedCouponCode('');
                    saveCoupon('');
                  }}
                  aria-label={t.cart.removeCoupon}
                  className="rounded-full p-1 text-gray-border hover:text-dark cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            {quote?.couponError && appliedCouponCode && (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {quote.couponError.message}
              </p>
            )}
          </div>

          <div className="border-t border-light-pink pt-3 space-y-2 text-sm">
            <div className="flex justify-between text-gray-text">
              <span>{t.cart.subtotal}</span>
              <span className="tabular-nums text-dark">{formatPrice(quote?.subtotal ?? 0)}</span>
            </div>
            {(quote?.discountAmount ?? 0) > 0 && (
              <div className="flex justify-between text-success">
                <span>{t.cart.discount}</span>
                <span className="tabular-nums">-{formatPrice(quote!.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-text">
              <span>{t.cart.deliveryFee}</span>
              <span className="tabular-nums text-dark">
                {(quote?.deliveryFee ?? 0) === 0
                  ? t.cart.freeDelivery
                  : formatPrice(quote!.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-light-pink pt-2.5 text-base font-semibold text-dark">
              <span>{t.cart.total}</span>
              <span className="tabular-nums">{formatPrice(quote?.total ?? 0)}</span>
            </div>
          </div>

          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={orderMutation.isPending || quoteQuery.isFetching}
            disabled={!quote || quote.hasStockIssues || mergeFailed}
          >
            {t.checkout.placeOrderBtn}
          </Button>
        </aside>
      </form>
    </div>
  );
}
