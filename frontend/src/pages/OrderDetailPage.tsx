import { useRef, useState } from 'react';
import {
  formatDateTime,
  formatPrice,
  type OrderStatus,
  type PaymentStatus,
} from '@bella/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Eye, Upload } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  buttonVariants,
  Input,
  Modal,
  Skeleton,
  useToast,
  type BadgeVariant,
} from '../components/ui';
import { t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';
import { getOptimizedImageUrl } from '../lib/image';
import {
  cancelOrderApi,
  fetchOrderById,
  fetchOrderReceipt,
  uploadReceiptFile,
} from '../lib/shoppingApi';

const orderStatusVariant: Record<OrderStatus, BadgeVariant> = {
  PENDING: 'warning',
  CONFIRMED: 'pink',
  PROCESSING: 'pink',
  SHIPPED: 'pink',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

const paymentStatusVariant: Record<PaymentStatus, BadgeVariant> = {
  UNPAID: 'neutral',
  AWAITING_CONFIRMATION: 'warning',
  PAID: 'success',
  REFUNDED: 'neutral',
};

export function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const toast = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ['orders', id],
    queryFn: () => fetchOrderById(id),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrderApi(id, { reason: cancelReason.trim() || undefined }),
    onSuccess: (updated) => {
      qc.setQueryData(['orders', id], updated);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      setCancelModalOpen(false);
      setCancelReason('');
      toast.success(t.orders.cancelledToast);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  const uploadReceiptMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile) throw new Error('Chek rasmini tanlang');
      return uploadReceiptFile(id, selectedFile, receiptNote);
    },
    onSuccess: (updated) => {
      qc.setQueryData(['orders', id], updated);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      setSelectedFile(null);
      setReceiptNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success(t.orders.receiptUploadedToast);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  const viewReceiptMutation = useMutation({
    mutationFn: () => fetchOrderReceipt(id),
    onSuccess: (res) => {
      setReceiptModalUrl(res.url);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-48 w-full rounded-[16px]" />
        <Skeleton className="h-64 w-full rounded-[16px]" />
      </div>
    );
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-dark">{t.orders.notFoundTitle}</h1>
        <Link to="/profile" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.orders.backToProfile}
        </Link>
      </div>
    );
  }

  const order = orderQuery.data;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div>
        <Link
          to="/profile"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-text hover:text-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.orders.backToProfile}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-dark">
              {t.orders.orderNumber} {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-gray-text">{formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={orderStatusVariant[order.status]}>
              {t.orders.statusLabels[order.status]}
            </Badge>
            <Badge variant={paymentStatusVariant[order.paymentStatus]}>
              {t.orders.paymentStatusLabels[order.paymentStatus]}
            </Badge>
            {order.canCancel && (
              <Button variant="outline" size="sm" onClick={() => setCancelModalOpen(true)}>
                {t.orders.cancelBtn}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Status timeline */}
      <section className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft">
        <h2 className="text-lg font-semibold text-dark mb-4">{t.orders.timelineTitle}</h2>
        <ol className="space-y-3">
          {order.statusHistory.map((step) => (
            <li key={step.id} className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 mt-0.5 text-dark shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-dark">
                    {t.orders.statusLabels[step.toStatus]}
                  </span>
                  <span className="text-xs text-gray-text">{formatDateTime(step.createdAt)}</span>
                </div>
                {step.note && <p className="text-xs text-gray-text mt-0.5">{step.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Bank transfer receipt section */}
      {order.paymentMethod === 'BANK_TRANSFER' && (
        <section className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft space-y-4">
          <h2 className="text-lg font-semibold text-dark">{t.orders.receiptSectionTitle}</h2>

          {order.bankTransferDetails && (
            <div className="rounded-[12px] border border-light-pink bg-cream/70 p-4 text-sm space-y-1">
              <p>
                <span className="text-gray-text">{t.checkout.bankLabel}:</span>{' '}
                <strong className="text-dark">{order.bankTransferDetails.bankName}</strong>
              </p>
              <p>
                <span className="text-gray-text">{t.checkout.cardLabel}:</span>{' '}
                <strong className="font-mono text-dark">{order.bankTransferDetails.cardNumber}</strong>
              </p>
              <p>
                <span className="text-gray-text">{t.checkout.holderLabel}:</span>{' '}
                <strong className="text-dark">{order.bankTransferDetails.holderName}</strong>
              </p>
            </div>
          )}

          {order.hasReceipt && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-cream/60 p-3.5 text-sm">
              <div>
                <p className="font-medium text-dark">{t.orders.receiptAwaitingNote}</p>
                {order.receiptNote && (
                  <p className="text-xs text-gray-text mt-0.5">{order.receiptNote}</p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                isLoading={viewReceiptMutation.isPending}
                onClick={() => viewReceiptMutation.mutate()}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                {t.orders.receiptViewBtn}
              </Button>
            </div>
          )}

          {order.canUploadReceipt && (
            <div className="space-y-3 border-t border-light-pink pt-4">
              <label htmlFor="receipt-file" className="block text-xs font-medium text-gray-text">
                {t.orders.receiptUploadLabel}
              </label>
              <input
                ref={fileInputRef}
                id="receipt-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-gray-text file:mr-3 file:rounded-[10px] file:border-0 file:bg-light-pink file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-dark hover:file:bg-soft-pink file:cursor-pointer"
              />
              <Input
                placeholder={t.orders.receiptNotePlaceholder}
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
              />
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedFile}
                isLoading={uploadReceiptMutation.isPending}
                onClick={() => uploadReceiptMutation.mutate()}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {t.orders.receiptUploadBtn}
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Items snapshot */}
      <section className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft space-y-4">
        <h2 className="text-lg font-semibold text-dark">{t.orders.itemsTitle}</h2>
        <div className="divide-y divide-light-pink/70">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
              <div className="h-18 w-14 shrink-0 overflow-hidden rounded-[10px] bg-light-pink/40">
                {item.imageUrl ? (
                  <img
                    src={getOptimizedImageUrl(item.imageUrl, 160)}
                    alt={item.productName}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-dark truncate">{item.productName}</p>
                <p className="text-xs text-gray-text">
                  {item.color} / {item.size} • {item.quantity} × {formatPrice(item.unitPrice)}
                </p>
              </div>
              <span className="text-sm font-semibold text-dark tabular-nums whitespace-nowrap">
                {formatPrice(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-light-pink pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between text-gray-text">
            <span>{t.cart.subtotal}</span>
            <span className="tabular-nums text-dark">{formatPrice(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-success">
              <span>
                {t.cart.discount}
                {order.couponCode ? ` (${order.couponCode})` : ''}
              </span>
              <span className="tabular-nums">-{formatPrice(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-text">
            <span>{t.cart.deliveryFee}</span>
            <span className="tabular-nums text-dark">
              {order.deliveryFee === 0 ? t.cart.freeDelivery : formatPrice(order.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between border-t border-light-pink pt-2.5 text-base font-semibold text-dark">
            <span>{t.cart.total}</span>
            <span className="tabular-nums">{formatPrice(order.total)}</span>
          </div>
        </div>
      </section>

      {/* Shipping & payment info */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft text-sm space-y-1">
          <h2 className="text-lg font-semibold text-dark mb-2">{t.orders.shippingTitle}</h2>
          <p className="font-medium text-dark">{order.recipientName}</p>
          <p className="text-gray-text">{order.recipientPhone}</p>
          <p className="text-gray-text">
            {order.region}, {order.city}, {order.street}
          </p>
          {order.customerNote && (
            <p className="pt-1 text-xs text-gray-text italic">{order.customerNote}</p>
          )}
        </section>

        <section className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft text-sm space-y-1.5">
          <h2 className="text-lg font-semibold text-dark mb-2">{t.orders.paymentTitle}</h2>
          <p className="text-dark">{t.orders.paymentMethodLabels[order.paymentMethod]}</p>
          <Badge variant={paymentStatusVariant[order.paymentStatus]}>
            {t.orders.paymentStatusLabels[order.paymentStatus]}
          </Badge>
        </section>
      </div>

      {/* Cancel confirmation modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={t.orders.cancelConfirmTitle}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-text">{t.orders.cancelConfirmDesc}</p>
          <Input
            label={t.orders.cancelReasonLabel}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              {t.orders.cancelBtn}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Private receipt viewer modal */}
      <Modal
        isOpen={Boolean(receiptModalUrl)}
        onClose={() => setReceiptModalUrl(null)}
        title={t.orders.receiptModalTitle}
        size="md"
      >
        {receiptModalUrl && (
          <div className="space-y-3">
            <img
              src={receiptModalUrl}
              alt={t.orders.receiptModalTitle}
              className="w-full max-h-[70vh] object-contain rounded-[12px] border border-light-pink bg-cream"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
