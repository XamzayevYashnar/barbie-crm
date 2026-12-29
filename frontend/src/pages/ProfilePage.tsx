import { useState } from 'react';
import {
  addressSchema,
  changePasswordSchema,
  formatDateTime,
  formatPrice,
  updateProfileSchema,
  UZBEKISTAN_REGIONS,
  type AddressDto,
  type AddressInput,
  type ApiSuccessResponse,
  type AuthUser,
  type ChangePasswordInput,
  type OrderStatus,
  type PaymentStatus,
  type UpdateProfileInput,
} from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import { useAuth } from '../auth/AuthContext';
import {
  Badge,
  Button,
  buttonVariants,
  Input,
  Modal,
  Pagination,
  ProductCard,
  Select,
  Skeleton,
  useToast,
  type BadgeVariant,
} from '../components/ui';
import { formatMessage, t } from '../i18n';
import { api, getApiErrorMessage } from '../lib/api';
import { getOptimizedImageUrl } from '../lib/image';
import { fetchOrders } from '../lib/shoppingApi';
import { useWishlist } from '../wishlist/useWishlist';

const orderStatusBadge: Record<OrderStatus, BadgeVariant> = {
  PENDING: 'warning',
  CONFIRMED: 'pink',
  PROCESSING: 'pink',
  SHIPPED: 'pink',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

const paymentStatusBadge: Record<PaymentStatus, BadgeVariant> = {
  UNPAID: 'neutral',
  AWAITING_CONFIRMATION: 'warning',
  PAID: 'success',
  REFUNDED: 'neutral',
};

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AddressDto | null>(null);
  const [ordersPage, setOrdersPage] = useState(1);

  const wishlist = useWishlist();

  const ordersQuery = useQuery({
    queryKey: ['orders', 'list', ordersPage],
    queryFn: () => fetchOrders(ordersPage, 5),
  });

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    values: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const addressForm = useForm<z.input<typeof addressSchema>, unknown, AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: '',
      recipientName: user?.fullName ?? '',
      phone: user?.phone ?? '',
      region: UZBEKISTAN_REGIONS[0],
      city: '',
      street: '',
      isDefault: false,
    },
  });

  const addressesQuery = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AddressDto[]>>('/me/addresses');
      return res.data.data;
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (values: UpdateProfileInput) => {
      const res = await api.patch<ApiSuccessResponse<AuthUser>>('/me', values);
      return res.data.data;
    },
    onSuccess: (updated) => {
      setUser(updated);
      toast.success(t.profile.profileUpdated);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (values: ChangePasswordInput) => {
      await api.patch('/me/password', values);
    },
    onSuccess: () => {
      passwordForm.reset();
      toast.success(t.profile.passwordUpdated);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  const createAddressMutation = useMutation({
    mutationFn: async (values: AddressInput) => {
      const res = await api.post<ApiSuccessResponse<AddressDto>>('/me/addresses', values);
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['me', 'addresses'] });
      setAddressModalOpen(false);
      addressForm.reset();
      toast.success(t.profile.addressAdded);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  const deleteAddressMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/me/addresses/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['me', 'addresses'] });
      setDeleteTarget(null);
      toast.success(t.profile.addressDeleted);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t.common.unexpectedError)),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-dark">{t.profile.title}</h1>
        <p className="mt-1 text-sm text-gray-text">{t.profile.subtitle}</p>
      </div>

      {/* Personal info */}
      <section className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-xl font-semibold text-dark">{t.profile.infoTitle}</h2>
          <Badge variant={user?.role === 'ADMIN' ? 'pink' : 'neutral'}>
            {t.profile.roleLabel}:{' '}
            {user?.role === 'ADMIN' ? t.profile.roleAdmin : t.profile.roleCustomer}
          </Badge>
        </div>

        <form
          onSubmit={profileForm.handleSubmit((vals) => updateProfileMutation.mutate(vals))}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          <Input
            label={t.auth.fullName}
            error={profileForm.formState.errors.fullName?.message}
            {...profileForm.register('fullName')}
          />
          <Input
            label={t.auth.phone}
            placeholder={t.auth.phonePlaceholder}
            error={profileForm.formState.errors.phone?.message}
            {...profileForm.register('phone')}
          />
          <Input label={t.auth.email} value={user?.email ?? ''} disabled className="sm:col-span-2" />
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" isLoading={updateProfileMutation.isPending}>
              {t.common.save}
            </Button>
          </div>
        </form>
      </section>

      {/* Orders */}
      <section className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink">
        <h2 className="text-xl font-semibold text-dark mb-5">{t.profile.ordersTab}</h2>
        {ordersQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !ordersQuery.data || ordersQuery.data.data.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Package className="h-8 w-8 text-gray-border" aria-hidden="true" />
            <p className="text-sm text-gray-text">{t.orders.empty}</p>
            <Link to="/shop" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {t.cart.goToShop}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {ordersQuery.data.data.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-light-pink bg-cream/50 p-4 hover:border-soft-pink transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-14 w-11 shrink-0 overflow-hidden rounded-[8px] bg-light-pink/40">
                    {order.previewImageUrl ? (
                      <img
                        src={getOptimizedImageUrl(order.previewImageUrl, 120)}
                        alt={order.orderNumber}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-dark">{order.orderNumber}</p>
                    <p className="text-xs text-gray-text">
                      {formatDateTime(order.createdAt)} •{' '}
                      {formatMessage(t.orders.itemsCount, { count: order.itemsCount })}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={orderStatusBadge[order.status]}>
                    {t.orders.statusLabels[order.status]}
                  </Badge>
                  <Badge variant={paymentStatusBadge[order.paymentStatus]}>
                    {t.orders.paymentStatusLabels[order.paymentStatus]}
                  </Badge>
                  <span className="text-sm font-semibold text-dark tabular-nums">
                    {formatPrice(order.total)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-gray-border" aria-hidden="true" />
                </div>
              </Link>
            ))}

            {ordersQuery.data.meta && (ordersQuery.data.meta.total ?? 0) > 5 && (
              <div className="pt-2">
                <Pagination
                  page={ordersPage}
                  totalPages={Math.max(1, Math.ceil((ordersQuery.data.meta.total ?? 0) / 5))}
                  onPageChange={setOrdersPage}
                />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Wishlist preview */}
      <section className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-xl font-semibold text-dark">{t.profile.wishlistTab}</h2>
          <Link to="/wishlist" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            {t.home.viewAll}
          </Link>
        </div>
        {wishlist.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="aspect-[3/4] w-full rounded-[16px]" />
            <Skeleton className="aspect-[3/4] w-full rounded-[16px]" />
          </div>
        ) : wishlist.items.length === 0 ? (
          <p className="text-sm text-gray-text py-2">{t.wishlist.emptyTitle}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {wishlist.items.slice(0, 4).map((w) => (
              <ProductCard key={w.id} product={w.product} />
            ))}
          </div>
        )}
      </section>

      {/* Addresses */}
      <section className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-xl font-semibold text-dark">{t.profile.addressesTitle}</h2>
          <Button variant="secondary" size="sm" onClick={() => setAddressModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.profile.addAddress}
          </Button>
        </div>

        {addressesQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !addressesQuery.data || addressesQuery.data.length === 0 ? (
          <p className="text-sm text-gray-text py-4">{t.profile.noAddresses}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {addressesQuery.data.map((addr) => (
              <div
                key={addr.id}
                className="flex flex-col gap-1.5 rounded-[14px] border border-light-pink bg-cream/60 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-gray-border shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold text-dark">
                      {addr.label || addr.recipientName}
                    </span>
                    {addr.isDefault && <Badge variant="pink">{t.profile.defaultBadge}</Badge>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(addr)}
                    aria-label={t.common.delete}
                    className="rounded-full p-1 text-gray-border hover:bg-danger-bg hover:text-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs text-dark">{addr.recipientName}</p>
                <p className="text-xs text-gray-text">{addr.phone}</p>
                <p className="text-xs text-gray-text">
                  {addr.region}, {addr.city}, {addr.street}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Change password */}
      <section className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink">
        <h2 className="text-xl font-semibold text-dark mb-5">{t.profile.passwordTitle}</h2>
        <form
          onSubmit={passwordForm.handleSubmit((vals) => changePasswordMutation.mutate(vals))}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          <Input
            label={t.auth.currentPassword}
            type="password"
            autoComplete="current-password"
            required
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <Input
            label={t.auth.newPassword}
            type="password"
            autoComplete="new-password"
            placeholder={t.auth.passwordPlaceholder}
            required
            error={passwordForm.formState.errors.newPassword?.message}
            {...passwordForm.register('newPassword')}
          />
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" variant="outline" isLoading={changePasswordMutation.isPending}>
              {t.auth.submitReset}
            </Button>
          </div>
        </form>
      </section>

      {/* Add address modal */}
      <Modal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        title={t.profile.addAddress}
      >
        <form
          onSubmit={addressForm.handleSubmit((vals) => createAddressMutation.mutate(vals))}
          className="flex flex-col gap-3.5"
          noValidate
        >
          <Input
            label={`${t.profile.labelField} (${t.common.optional})`}
            placeholder="Uy"
            error={addressForm.formState.errors.label?.message}
            {...addressForm.register('label')}
          />
          <Input
            label={t.profile.recipientName}
            required
            error={addressForm.formState.errors.recipientName?.message}
            {...addressForm.register('recipientName')}
          />
          <Input
            label={t.auth.phone}
            placeholder={t.auth.phonePlaceholder}
            required
            error={addressForm.formState.errors.phone?.message}
            {...addressForm.register('phone')}
          />
          <Select
            label={t.profile.region}
            required
            options={UZBEKISTAN_REGIONS.map((r) => ({ value: r, label: r }))}
            error={addressForm.formState.errors.region?.message}
            {...addressForm.register('region')}
          />
          <Input
            label={t.profile.city}
            required
            error={addressForm.formState.errors.city?.message}
            {...addressForm.register('city')}
          />
          <Input
            label={t.profile.street}
            required
            error={addressForm.formState.errors.street?.message}
            {...addressForm.register('street')}
          />
          <label className="flex items-center gap-2 text-sm text-dark cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-dark"
              {...addressForm.register('isDefault')}
            />
            {t.profile.setAsDefault}
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddressModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={createAddressMutation.isPending}>
              {t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete address confirmation */}
      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t.common.delete}
        size="sm"
      >
        <p className="text-sm text-gray-text">{t.profile.confirmDeleteAddress}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            {t.common.cancel}
          </Button>
          <Button
            variant="danger"
            isLoading={deleteAddressMutation.isPending}
            onClick={() => deleteTarget && deleteAddressMutation.mutate(deleteTarget.id)}
          >
            {t.common.delete}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
