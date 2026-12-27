import { useState } from 'react';
import {
  AUDIENCES,
  formatPrice,
  PRODUCT_STATUSES,
  type AdminCategoryDto,
  type AdminProductListItemDto,
  type ApiSuccessResponse,
  type Audience,
  type ProductStatus,
} from '@bella/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Copy, ImageIcon, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Pagination,
  Select,
  buttonVariants,
  useToast,
  type BadgeVariant,
  type ColumnDef,
} from '../../components/ui';
import { formatMessage, t } from '../../i18n';
import { api, getApiErrorMessage } from '../../lib/api';

const statusBadgeVariant: Record<ProductStatus, BadgeVariant> = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  ARCHIVED: 'warning',
};

export function AdminProductsPage() {
  const toast = useToast();
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [audience, setAudience] = useState<'' | Audience>('');
  const [status, setStatus] = useState<'' | ProductStatus>('');
  const [deleteTarget, setDeleteTarget] = useState<AdminProductListItemDto | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminCategoryDto[]>>('/admin/categories', {
        params: { page: 1, limit: 100 },
      });
      return res.data.data;
    },
  });

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', { page, search, categoryId, audience, status }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (search.trim()) params.search = search.trim();
      if (categoryId) params.categoryId = categoryId;
      if (audience) params.audience = audience;
      if (status) params.status = status;
      const res = await api.get<ApiSuccessResponse<AdminProductListItemDto[]>>('/admin/products', {
        params,
      });
      return res.data;
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/products/${id}/duplicate`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(t.admin.productsPage.duplicatedToast);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/products/${id}/archive`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(t.admin.productsPage.archivedToast);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete<ApiSuccessResponse<{ archived: boolean; deleted: boolean }>>(
        `/admin/products/${id}`,
      );
      return res.data.data;
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(
        result.archived ? t.admin.productsPage.archivedToast : t.admin.productsPage.deletedToast,
      );
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const columns: ColumnDef<AdminProductListItemDto>[] = [
    {
      key: 'product',
      header: t.admin.productsPage.colProduct,
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[210px]">
          {p.mainImageUrl ? (
            <img
              src={p.mainImageUrl}
              alt={p.name}
              className="w-10 aspect-[3/4] rounded-[10px] object-cover border border-light-pink shrink-0"
              loading="lazy"
            />
          ) : (
            <div className="flex w-10 aspect-[3/4] items-center justify-center rounded-[10px] bg-cream border border-light-pink text-gray-border shrink-0">
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <Link
              to={`/admin/products/${p.id}`}
              className="font-medium text-dark hover:underline block truncate max-w-[220px]"
            >
              {p.name}
            </Link>
            <span className="font-mono text-xs text-gray-text block truncate max-w-[220px]">
              {p.slug}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: t.admin.productsPage.colCategory,
      render: (p) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="text-sm text-dark">{p.categoryName}</p>
          <p className="text-xs text-gray-text">{t.admin.audienceLabels[p.audience]}</p>
        </div>
      ),
    },
    {
      key: 'price',
      header: t.admin.productsPage.colPrice,
      render: (p) => (
        <div className="whitespace-nowrap tabular-nums">
          {p.discountPrice !== null ? (
            <>
              <p className="font-medium text-dark">{formatPrice(p.discountPrice)}</p>
              <p className="text-xs text-gray-text line-through">{formatPrice(p.price)}</p>
            </>
          ) : (
            <p className="font-medium text-dark">{formatPrice(p.price)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      header: t.admin.productsPage.colStock,
      render: (p) => (
        <div className="whitespace-nowrap tabular-nums">
          <p className="font-medium text-dark">{p.totalStock}</p>
          <p className="text-xs text-gray-text">{p.variantsCount} variant</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: t.admin.productsPage.colStatus,
      render: (p) => (
        <Badge variant={statusBadgeVariant[p.status]}>
          {t.admin.productStatusLabels[p.status]}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t.admin.productsPage.colActions,
      className: 'text-right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            to={`/admin/products/${p.id}`}
            aria-label={`${t.common.edit}: ${p.name}`}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Button
            variant="ghost"
            size="sm"
            title={t.admin.productsPage.duplicate}
            aria-label={`${t.admin.productsPage.duplicate}: ${p.name}`}
            disabled={duplicateMutation.isPending}
            onClick={() => duplicateMutation.mutate(p.id)}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </Button>
          {p.status !== 'ARCHIVED' && (
            <Button
              variant="ghost"
              size="sm"
              title={t.admin.productsPage.archive}
              aria-label={`${t.admin.productsPage.archive}: ${p.name}`}
              disabled={archiveMutation.isPending}
              onClick={() => archiveMutation.mutate(p.id)}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-label={`${t.common.delete}: ${p.name}`}
            onClick={() => setDeleteTarget(p)}
            className="text-danger hover:bg-danger-bg"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const rows = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-dark">{t.admin.productsPage.title}</h1>
          <p className="mt-1 text-sm text-gray-text">{t.admin.productsPage.subtitle}</p>
        </div>
        <Link to="/admin/products/new" className={buttonVariants({ variant: 'primary' })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.admin.productsPage.addButton}
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-border"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t.admin.searchPlaceholder}
            aria-label={t.common.search}
            className="pl-10"
          />
        </div>

        <Select
          aria-label={t.admin.productsPage.colCategory}
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: t.admin.allCategories },
            ...(categoriesQuery.data ?? []).map((cat) => ({
              value: cat.id,
              label: cat.name,
            })),
          ]}
        />

        <Select
          aria-label={t.admin.productEditor.audienceLabel}
          value={audience}
          onChange={(e) => {
            setAudience(e.target.value as '' | Audience);
            setPage(1);
          }}
          options={[
            { value: '', label: t.admin.allAudiences },
            ...AUDIENCES.map((a) => ({ value: a, label: t.admin.audienceLabels[a] })),
          ]}
        />

        <Select
          aria-label={t.admin.productsPage.colStatus}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | ProductStatus);
            setPage(1);
          }}
          options={[
            { value: '', label: t.admin.allStatuses },
            ...PRODUCT_STATUSES.map((s) => ({ value: s, label: t.admin.productStatusLabels[s] })),
          ]}
        />
      </div>

      {productsQuery.isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-danger/30 bg-danger-bg p-5 text-sm text-danger"
        >
          {getApiErrorMessage(productsQuery.error, t.common.unexpectedError)}
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={productsQuery.isLoading}
          />
          {meta && (
            <Pagination
              page={meta.page ?? 1}
              totalPages={meta.totalPages ?? 1}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      {/* Delete / Archive Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.admin.productsPage.deleteConfirmTitle}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-text">
            {formatMessage(t.admin.productsPage.deleteConfirmDesc, {
              name: deleteTarget?.name ?? '',
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {t.common.delete}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
