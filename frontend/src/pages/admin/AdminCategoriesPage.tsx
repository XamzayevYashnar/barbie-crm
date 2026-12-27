import { useRef, useState } from 'react';
import {
  createCategorySchema,
  slugify,
  type AdminCategoryDto,
  type ApiSuccessResponse,
  type CreateCategoryInput,
} from '@bella/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageIcon, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Pagination,
  Select,
  useToast,
  type ColumnDef,
} from '../../components/ui';
import { formatMessage, t } from '../../i18n';
import { api, getApiErrorMessage } from '../../lib/api';
import { uploadImageFile } from '../../lib/upload';

type CategoryFormValues = z.input<typeof createCategorySchema>;

export function AdminCategoriesPage() {
  const toast = useToast();
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'true' | 'false'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryDto | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryDto | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CategoryFormValues, unknown, CreateCategoryInput>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: {
      name: '',
      slug: '',
      imageUrl: null,
      imageId: null,
      sortOrder: 0,
      isActive: true,
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', { page, search, statusFilter }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.isActive = statusFilter;
      const res = await api.get<ApiSuccessResponse<AdminCategoryDto[]>>('/admin/categories', {
        params,
      });
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: CreateCategoryInput) => {
      if (editing) {
        const res = await api.patch<ApiSuccessResponse<AdminCategoryDto>>(
          `/admin/categories/${editing.id}`,
          values,
        );
        return res.data.data;
      }
      const res = await api.post<ApiSuccessResponse<AdminCategoryDto>>('/admin/categories', values);
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(
        editing ? t.admin.categoriesPage.updatedToast : t.admin.categoriesPage.createdToast,
      );
      closeModal();
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/categories/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(t.admin.categoriesPage.deletedToast);
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const openCreateModal = () => {
    setEditing(null);
    setSlugTouched(false);
    form.reset({
      name: '',
      slug: '',
      imageUrl: null,
      imageId: null,
      sortOrder: 0,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (cat: AdminCategoryDto) => {
    setEditing(cat);
    setSlugTouched(true);
    form.reset({
      name: cat.name,
      slug: cat.slug,
      imageUrl: cat.imageUrl,
      imageId: cat.imageId,
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const uploaded = await uploadImageFile(file, 'categories');
      form.setValue('imageUrl', uploaded.url, { shouldValidate: true });
      form.setValue('imageId', uploaded.publicId);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.admin.productEditor.uploadErrorToast));
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const imageUrlValue = useWatch({ control: form.control, name: 'imageUrl' });
  const nameValue = useWatch({ control: form.control, name: 'name' });

  const columns: ColumnDef<AdminCategoryDto>[] = [
    {
      key: 'name',
      header: t.admin.categoriesPage.colName,
      render: (cat) => (
        <div className="flex items-center gap-3 min-w-[180px]">
          {cat.imageUrl ? (
            <img
              src={cat.imageUrl}
              alt={cat.name}
              className="h-10 w-10 rounded-[10px] object-cover border border-light-pink shrink-0"
              loading="lazy"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-cream border border-light-pink text-gray-border shrink-0">
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
            </div>
          )}
          <span className="font-medium text-dark">{cat.name}</span>
        </div>
      ),
    },
    {
      key: 'slug',
      header: t.admin.categoriesPage.colSlug,
      render: (cat) => <span className="font-mono text-xs text-gray-text">{cat.slug}</span>,
    },
    {
      key: 'sortOrder',
      header: t.admin.categoriesPage.colOrder,
      render: (cat) => <span className="tabular-nums">{cat.sortOrder}</span>,
    },
    {
      key: 'productsCount',
      header: t.admin.categoriesPage.colProducts,
      render: (cat) => <span className="tabular-nums">{cat.productsCount}</span>,
    },
    {
      key: 'status',
      header: t.admin.categoriesPage.colStatus,
      render: (cat) => (
        <Badge variant={cat.isActive ? 'success' : 'neutral'}>
          {cat.isActive ? t.admin.statusActive : t.admin.statusInactive}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t.admin.categoriesPage.colActions,
      className: 'text-right',
      render: (cat) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`${t.common.edit}: ${cat.name}`}
            onClick={() => openEditModal(cat)}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`${t.common.delete}: ${cat.name}`}
            onClick={() => setDeleteTarget(cat)}
            className="text-danger hover:bg-danger-bg"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const meta = categoriesQuery.data?.meta;
  const rows = categoriesQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-dark">{t.admin.categoriesPage.title}</h1>
          <p className="mt-1 text-sm text-gray-text">{t.admin.categoriesPage.subtitle}</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.admin.categoriesPage.addButton}
        </Button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px]">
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
          aria-label={t.admin.categoriesPage.colStatus}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'true' | 'false');
            setPage(1);
          }}
          options={[
            { value: 'all', label: t.admin.allStatuses },
            { value: 'true', label: t.admin.statusActive },
            { value: 'false', label: t.admin.statusInactive },
          ]}
        />
      </div>

      {categoriesQuery.isError ? (
        <div
          role="alert"
          className="rounded-[16px] border border-danger/30 bg-danger-bg p-5 text-sm text-danger"
        >
          {getApiErrorMessage(categoriesQuery.error, t.common.unexpectedError)}
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={categoriesQuery.isLoading}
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

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={
          editing ? t.admin.categoriesPage.editTitle : t.admin.categoriesPage.createTitle
        }
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="space-y-4"
        >
          <Input
            label={t.admin.categoriesPage.nameLabel}
            required
            error={form.formState.errors.name?.message}
            {...form.register('name', {
              onChange: (e) => {
                if (!editing && !slugTouched) {
                  form.setValue('slug', slugify(e.target.value), { shouldValidate: true });
                }
              },
            })}
          />

          <Input
            label={t.admin.categoriesPage.slugLabel}
            required
            error={form.formState.errors.slug?.message}
            {...form.register('slug', {
              onChange: () => setSlugTouched(true),
            })}
          />

          <Input
            label={t.admin.categoriesPage.orderLabel}
            type="number"
            min={0}
            max={9999}
            error={form.formState.errors.sortOrder?.message}
            {...form.register('sortOrder')}
          />

          <div className="space-y-2">
            <span className="block text-sm font-medium text-dark">
              {t.admin.categoriesPage.imageLabel}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrlValue ? (
                <div className="relative h-20 w-20 rounded-[12px] overflow-hidden border border-light-pink">
                  <img
                    src={imageUrlValue}
                    alt={nameValue || 'Kategoriya rasmi'}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={t.admin.categoriesPage.removeImage}
                    onClick={() => {
                      form.setValue('imageUrl', null);
                      form.setValue('imageId', null);
                    }}
                    className="absolute right-1 top-1 rounded-full bg-surface/90 p-1 text-dark shadow-soft hover:bg-danger-bg hover:text-danger cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploadingImage
                  ? t.admin.productEditor.uploading
                  : t.admin.categoriesPage.uploadImage}
              </Button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-dark cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-dark"
              {...form.register('isActive')}
            />
            <span>{t.admin.categoriesPage.activeLabel}</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending || uploadingImage}>
              {t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.admin.categoriesPage.deleteConfirmTitle}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-text">
            {formatMessage(t.admin.categoriesPage.deleteConfirmDesc, {
              name: deleteTarget?.name ?? '',
            })}
          </p>
          {deleteTarget && deleteTarget.productsCount > 0 && (
            <div className="rounded-[12px] border border-warning/30 bg-warning-bg p-3 text-xs text-warning">
              {formatMessage(t.admin.categoriesPage.hasProductsWarning, {
                count: deleteTarget.productsCount,
              })}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              disabled={Boolean(deleteTarget && deleteTarget.productsCount > 0)}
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
