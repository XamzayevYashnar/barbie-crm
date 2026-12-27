import { useRef, useState, type FormEvent } from 'react';
import {
  AUDIENCES,
  createProductSchema,
  PRODUCT_STATUSES,
  slugify,
  type AdminCategoryDto,
  type AdminProductDetailDto,
  type ApiSuccessResponse,
  type Audience,
  type ProductStatus,
  type SizeGuideDto,
} from '@bella/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Input, Select, Skeleton, useToast } from '../../components/ui';
import { t } from '../../i18n';
import { api, getApiErrorMessage } from '../../lib/api';
import { cn } from '../../lib/cn';
import { uploadImageFile } from '../../lib/upload';

interface ColorItem {
  name: string;
  hex: string;
}

interface ImageItem {
  id?: string;
  url: string;
  publicId: string | null;
  color: string | null;
  altText: string;
  isMain: boolean;
}

interface VariantItem {
  id?: string;
  size: string;
  color: string;
  colorHex: string | null;
  sku: string;
  stock: number;
  isArchived: boolean;
  inOrders?: boolean;
}

type SizeGuideRow = SizeGuideDto['rows'][number];

const PRESET_STANDARD = ['XS', 'S', 'M', 'L', 'XL'];
const PRESET_KIDS = ['98', '104', '110', '116', '122', '128'];

function makeSkuToken(value: string, maxLen: number): string {
  const cleaned = slugify(value).replace(/-/g, '').toUpperCase();
  return (cleaned || 'ITEM').slice(0, maxLen);
}

function extractInitialColors(p?: AdminProductDetailDto): ColorItem[] {
  if (!p) return [];
  const list: ColorItem[] = [];
  const seen = new Set<string>();
  for (const v of p.variants) {
    if (!seen.has(v.color)) {
      seen.add(v.color);
      list.push({ name: v.color, hex: v.colorHex ?? '#F8C8DC' });
    }
  }
  return list;
}

function extractInitialSizes(p?: AdminProductDetailDto): string[] {
  if (!p) return [];
  const list: string[] = [];
  const seen = new Set<string>();
  for (const v of p.variants) {
    if (!seen.has(v.size)) {
      seen.add(v.size);
      list.push(v.size);
    }
  }
  return list;
}

export function AdminProductEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminCategoryDto[]>>('/admin/categories', {
        params: { page: 1, limit: 100 },
      });
      return res.data.data;
    },
  });

  const productQuery = useQuery({
    queryKey: ['admin', 'products', id],
    enabled: isEdit,
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminProductDetailDto>>(
        `/admin/products/${id}`,
      );
      return res.data.data;
    },
  });

  if (categoriesQuery.isLoading || (isEdit && productQuery.isLoading)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (categoriesQuery.isError) {
    return (
      <div
        role="alert"
        className="rounded-[16px] border border-danger/30 bg-danger-bg p-5 text-sm text-danger"
      >
        {getApiErrorMessage(categoriesQuery.error, t.common.unexpectedError)}
      </div>
    );
  }

  if (isEdit && productQuery.isError) {
    return (
      <div
        role="alert"
        className="rounded-[16px] border border-danger/30 bg-danger-bg p-5 text-sm text-danger"
      >
        {getApiErrorMessage(productQuery.error, t.common.unexpectedError)}
      </div>
    );
  }

  return (
    <ProductEditorForm
      key={productQuery.data?.id ?? 'new'}
      categories={categoriesQuery.data ?? []}
      initialProduct={productQuery.data}
    />
  );
}

interface ProductEditorFormProps {
  categories: AdminCategoryDto[];
  initialProduct?: AdminProductDetailDto;
}

function ProductEditorForm({ categories, initialProduct }: ProductEditorFormProps) {
  const isEdit = Boolean(initialProduct);
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Basic fields
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories[0]?.id ?? '',
  );
  const [audience, setAudience] = useState<Audience>(initialProduct?.audience ?? 'WOMEN');
  const [status, setStatus] = useState<ProductStatus>(initialProduct?.status ?? 'DRAFT');
  const [price, setPrice] = useState(
    initialProduct ? String(initialProduct.price) : '',
  );
  const [discountPrice, setDiscountPrice] = useState(
    initialProduct && initialProduct.discountPrice !== null
      ? String(initialProduct.discountPrice)
      : '',
  );

  // Images
  const [images, setImages] = useState<ImageItem[]>(() =>
    (initialProduct?.images ?? []).map((img) => ({
      id: img.id,
      url: img.url,
      publicId: img.publicId,
      color: img.color,
      altText: img.altText ?? '',
      isMain: img.isMain,
    })),
  );
  const [uploadingImages, setUploadingImages] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Variants & matrix builder
  const [colors, setColors] = useState<ColorItem[]>(() => extractInitialColors(initialProduct));
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#F8C8DC');
  const [sizes, setSizes] = useState<string[]>(() => extractInitialSizes(initialProduct));
  const [newSize, setNewSize] = useState('');
  const [variants, setVariants] = useState<VariantItem[]>(() =>
    (initialProduct?.variants ?? []).map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: v.sku,
      stock: v.stock,
      isArchived: v.isArchived,
      inOrders: v.inOrders,
    })),
  );
  const inOrders = initialProduct?.inOrders ?? false;

  // Size guide
  const [sizeGuideRows, setSizeGuideRows] = useState<SizeGuideRow[]>(
    () => initialProduct?.sizeGuide?.rows ?? [],
  );

  // Field validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const saveMutation = useMutation({
    mutationFn: async (payload: unknown) => {
      if (initialProduct) {
        const res = await api.patch<ApiSuccessResponse<AdminProductDetailDto>>(
          `/admin/products/${initialProduct.id}`,
          payload,
        );
        return res.data.data;
      }
      const res = await api.post<ApiSuccessResponse<AdminProductDetailDto>>(
        '/admin/products',
        payload,
      );
      return res.data.data;
    },
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(isEdit ? t.admin.productEditor.updatedToast : t.admin.productEditor.createdToast);
      if (!isEdit) {
        navigate(`/admin/products/${saved.id}`, { replace: true });
      } else {
        qc.setQueryData(['admin', 'products', saved.id], saved);
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  // --- Image helpers ---
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingImages(true);
    try {
      const files = Array.from(fileList);
      const uploadedItems: ImageItem[] = [];
      for (const file of files) {
        const uploaded = await uploadImageFile(file, 'products');
        uploadedItems.push({
          url: uploaded.url,
          publicId: uploaded.publicId,
          color: null,
          altText: name.trim(),
          isMain: false,
        });
      }
      setImages((prev) => {
        const next = [...prev, ...uploadedItems];
        if (next.length > 0 && !next.some((img) => img.isMain)) {
          next[0] = { ...next[0]!, isMain: true };
        }
        return next;
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.admin.productEditor.uploadErrorToast));
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      if (!moved) return prev;
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const setMainImage = (idx: number) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, isMain: i === idx })));
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((img) => img.isMain)) {
        next[0] = { ...next[0]!, isMain: true };
      }
      return next;
    });
  };

  // --- Color / Size / Variant Matrix helpers ---
  const addColor = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    if (colors.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewColorName('');
      return;
    }
    setColors((prev) => [...prev, { name: trimmed, hex: newColorHex }]);
    setNewColorName('');
  };

  const removeColor = (colorName: string) => {
    setColors((prev) => prev.filter((c) => c.name !== colorName));
  };

  const addSize = (rawSize: string) => {
    const trimmed = rawSize.trim();
    if (!trimmed) return;
    if (sizes.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
    setSizes((prev) => [...prev, trimmed]);
  };

  const applyPresetSizes = (preset: readonly string[]) => {
    setSizes((prev) => {
      const next = [...prev];
      for (const s of preset) {
        if (!next.some((x) => x.toLowerCase() === s.toLowerCase())) {
          next.push(s);
        }
      }
      return next;
    });
  };

  const generateVariantMatrix = () => {
    if (colors.length === 0 || sizes.length === 0) return;

    const existingMap = new Map(
      variants.map((v) => [`${v.color.toLowerCase()}::${v.size.toLowerCase()}`, v]),
    );
    const usedSkus = new Set(variants.map((v) => v.sku.toUpperCase()));
    const slugPrefix = makeSkuToken(slug || name || 'BS', 8);

    const nextVariants: VariantItem[] = [];
    for (const c of colors) {
      for (const s of sizes) {
        const key = `${c.name.toLowerCase()}::${s.toLowerCase()}`;
        const existing = existingMap.get(key);
        if (existing) {
          nextVariants.push({
            ...existing,
            color: c.name,
            colorHex: c.hex,
            size: s,
          });
        } else {
          const baseSku = `${slugPrefix}-${makeSkuToken(c.name, 4)}-${makeSkuToken(s, 4)}`;
          let candidate = baseSku;
          let counter = 2;
          while (usedSkus.has(candidate)) {
            candidate = `${baseSku}-${counter++}`;
          }
          usedSkus.add(candidate);
          nextVariants.push({
            size: s,
            color: c.name,
            colorHex: c.hex,
            sku: candidate,
            stock: 0,
            isArchived: false,
          });
        }
      }
    }
    setVariants(nextVariants);
  };

  const updateVariant = (idx: number, patch: Partial<VariantItem>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeOrArchiveVariant = (idx: number) => {
    setVariants((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      if (target.inOrders) {
        return prev.map((v, i) => (i === idx ? { ...v, isArchived: !v.isArchived } : v));
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  // --- Size guide helpers ---
  const addSizeGuideRow = () => {
    setSizeGuideRows((prev) => [...prev, { size: '', chest: '', waist: '', hips: '', length: '' }]);
  };

  const updateSizeGuideRow = (idx: number, patch: Partial<SizeGuideRow>) => {
    setSizeGuideRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeSizeGuideRow = (idx: number) => {
    setSizeGuideRows((prev) => prev.filter((_, i) => i !== idx));
  };

  // --- Submit ---
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});

    const cleanedRows = sizeGuideRows
      .filter((r) => r.size.trim().length > 0)
      .map((r) => ({
        size: r.size.trim(),
        ...(r.chest?.trim() ? { chest: r.chest.trim() } : {}),
        ...(r.waist?.trim() ? { waist: r.waist.trim() } : {}),
        ...(r.hips?.trim() ? { hips: r.hips.trim() } : {}),
        ...(r.length?.trim() ? { length: r.length.trim() } : {}),
      }));

    const payload = {
      name,
      slug,
      description,
      price: price === '' ? -1 : Number(price),
      discountPrice: discountPrice.trim() === '' ? null : Number(discountPrice),
      categoryId,
      audience,
      status,
      sizeGuide: cleanedRows.length > 0 ? { unit: 'cm' as const, rows: cleanedRows } : null,
      images: images.map((img, idx) => ({
        url: img.url,
        publicId: img.publicId,
        color: img.color,
        altText: img.altText.trim() || null,
        isMain: img.isMain,
        sortOrder: idx,
      })),
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        sku: v.sku,
        stock: Number.isFinite(v.stock) ? v.stock : 0,
        isArchived: v.isArchived,
      })),
    };

    const parsed = createProductSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      toast.error(parsed.error.issues[0]?.message ?? t.common.errorTitle);
      return;
    }

    saveMutation.mutate(parsed.data);
  };

  const availableColorNames = Array.from(
    new Set([
      ...colors.map((c) => c.name),
      ...variants.map((v) => v.color),
    ]),
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 text-sm text-gray-text hover:text-dark mb-1"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t.admin.productEditor.backToList}
          </Link>
          <h1 className="text-3xl font-semibold text-dark">
            {isEdit ? t.admin.productEditor.editTitle : t.admin.productEditor.createTitle}
          </h1>
          <p className="mt-1 text-sm text-gray-text">{t.admin.productEditor.subtitle}</p>
        </div>
        <Button type="submit" isLoading={saveMutation.isPending || uploadingImages}>
          {t.admin.productEditor.savePublishBtn}
        </Button>
      </div>

      {/* Section 1: Basic Info */}
      <section className="rounded-[16px] bg-surface p-5 sm:p-6 shadow-soft border border-light-pink space-y-4">
        <h2 className="text-xl font-semibold text-dark">{t.admin.productEditor.basicSection}</h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={t.admin.productEditor.nameLabel}
            required
            value={name}
            error={errors.name}
            onChange={(e) => {
              const val = e.target.value;
              setName(val);
              if (!isEdit && !slugTouched) {
                setSlug(slugify(val));
              }
            }}
          />

          <Input
            label={t.admin.productEditor.slugLabel}
            required
            value={slug}
            error={errors.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="product-desc" className="text-sm font-medium text-dark">
            {t.admin.productEditor.descLabel}
            <span className="text-danger ml-0.5" aria-hidden="true">
              *
            </span>
          </label>
          <textarea
            id="product-desc"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={errors.description ? 'true' : 'false'}
            className={cn(
              'w-full rounded-[12px] border bg-surface px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-text/70 transition-colors',
              errors.description
                ? 'border-danger focus-visible:outline-danger'
                : 'border-gray-border/50 hover:border-gray-border focus-visible:border-dark',
            )}
          />
          {errors.description && (
            <p role="alert" className="text-xs text-danger">
              {errors.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label={t.admin.productEditor.categoryLabel}
            required
            value={categoryId}
            error={errors.categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            placeholder={t.admin.categoriesPage.noCategoryOption}
            options={categories.map((c) => ({
              value: c.id,
              label: c.name,
            }))}
          />

          <Select
            label={t.admin.productEditor.audienceLabel}
            required
            value={audience}
            error={errors.audience}
            onChange={(e) => setAudience(e.target.value as Audience)}
            options={AUDIENCES.map((a) => ({
              value: a,
              label: t.admin.audienceLabels[a],
            }))}
          />

          <Select
            label={t.admin.productEditor.statusLabel}
            required
            value={status}
            error={errors.status}
            onChange={(e) => setStatus(e.target.value as ProductStatus)}
            options={PRODUCT_STATUSES.map((s) => ({
              value: s,
              label: t.admin.productStatusLabels[s],
            }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={t.admin.productEditor.priceLabel}
            type="number"
            min={0}
            required
            value={price}
            error={errors.price}
            onChange={(e) => setPrice(e.target.value)}
          />

          <Input
            label={t.admin.productEditor.discountPriceLabel}
            type="number"
            min={0}
            value={discountPrice}
            error={errors.discountPrice}
            onChange={(e) => setDiscountPrice(e.target.value)}
          />
        </div>
      </section>

      {/* Section 2: Images */}
      <section className="rounded-[16px] bg-surface p-5 sm:p-6 shadow-soft border border-light-pink space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-dark">
              {t.admin.productEditor.imagesSection}
            </h2>
            <p className="mt-0.5 text-xs text-gray-text">{t.admin.productEditor.imagesHint}</p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <Button
              type="button"
              variant="secondary"
              isLoading={uploadingImages}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploadingImages
                ? t.admin.productEditor.uploading
                : t.admin.productEditor.uploadImagesBtn}
            </Button>
          </div>
        </div>

        {images.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-gray-border/50 bg-cream/60 p-6 text-center text-sm text-gray-text">
            {t.admin.productEditor.noImagesYet}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {images.map((img, idx) => (
              <div
                key={`${img.url}-${idx}`}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveImage(dragIndex, idx);
                  setDragIndex(null);
                }}
                className={cn(
                  'rounded-[14px] border bg-cream/40 p-3 space-y-2.5 transition-all',
                  img.isMain ? 'border-soft-pink ring-1 ring-soft-pink' : 'border-light-pink',
                )}
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] bg-surface border border-light-pink">
                  <img
                    src={img.url}
                    alt={img.altText || name || 'Mahsulot rasmi'}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-medium text-dark shadow-soft">
                    <GripVertical className="h-3.5 w-3.5 text-gray-border" aria-hidden="true" />
                    {idx + 1}
                  </div>
                  {img.isMain && (
                    <Badge variant="pink" className="absolute right-2 top-2 shadow-soft">
                      <Star className="h-3 w-3 mr-1 fill-current" aria-hidden="true" />
                      {t.admin.productEditor.mainImageBadge}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={idx === 0}
                      aria-label={t.admin.productEditor.moveUp}
                      onClick={() => moveImage(idx, idx - 1)}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={idx === images.length - 1}
                      aria-label={t.admin.productEditor.moveDown}
                      onClick={() => moveImage(idx, idx + 1)}
                    >
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>

                  {!img.isMain && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setMainImage(idx)}
                    >
                      {t.admin.productEditor.setAsMain}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t.admin.productEditor.removeImage}
                    className="text-danger hover:bg-danger-bg"
                    onClick={() => removeImage(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <Select
                  aria-label={t.admin.productEditor.colorLinkLabel}
                  value={img.color ?? ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    setImages((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, color: val } : item)),
                    );
                  }}
                  options={[
                    { value: '', label: t.admin.productEditor.noColorLink },
                    ...availableColorNames.map((c) => ({ value: c, label: c })),
                  ]}
                />

                <Input
                  aria-label={t.admin.productEditor.altTextPlaceholder}
                  placeholder={t.admin.productEditor.altTextPlaceholder}
                  value={img.altText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setImages((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, altText: val } : item)),
                    );
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Variants Matrix */}
      <section className="rounded-[16px] bg-surface p-5 sm:p-6 shadow-soft border border-light-pink space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-dark">
            {t.admin.productEditor.variantsSection}
          </h2>
          <p className="mt-0.5 text-xs text-gray-text">{t.admin.productEditor.variantsHint}</p>
        </div>

        {inOrders && (
          <div className="rounded-[12px] border border-warning/30 bg-warning-bg p-3 text-xs text-warning">
            {t.admin.productEditor.inOrdersNote}
          </div>
        )}

        {errors.variants && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger/30 bg-danger-bg p-3 text-xs text-danger"
          >
            {errors.variants}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Colors builder */}
          <div className="rounded-[12px] border border-light-pink bg-cream/40 p-4 space-y-3">
            <span className="block text-sm font-medium text-dark">
              {t.admin.productEditor.colorsLabel}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[140px]">
                <Input
                  placeholder={t.admin.productEditor.colorNamePlaceholder}
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addColor();
                    }
                  }}
                />
              </div>
              <input
                type="color"
                aria-label={t.admin.productEditor.colorHexLabel}
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="h-11 w-11 rounded-[10px] border border-gray-border/50 bg-surface p-1 cursor-pointer"
              />
              <Button type="button" variant="outline" size="sm" onClick={addColor}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t.admin.productEditor.addColorBtn}
              </Button>
            </div>
            {colors.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <span
                    key={c.name}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-light-pink px-3 py-1 text-xs font-medium text-dark"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-gray-border/40"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                    {c.name}
                    <button
                      type="button"
                      onClick={() => removeColor(c.name)}
                      aria-label={`${t.common.delete}: ${c.name}`}
                      className="text-gray-border hover:text-danger cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Sizes builder */}
          <div className="rounded-[12px] border border-light-pink bg-cream/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-dark">
                {t.admin.productEditor.sizesLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPresetSizes(PRESET_STANDARD)}
                >
                  {t.admin.productEditor.presetStandard}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPresetSizes(PRESET_KIDS)}
                >
                  {t.admin.productEditor.presetKids}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[140px]">
                <Input
                  placeholder={t.admin.productEditor.sizePlaceholder}
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSize(newSize);
                      setNewSize('');
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  addSize(newSize);
                  setNewSize('');
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t.admin.productEditor.addSizeBtn}
              </Button>
            </div>
            {sizes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-light-pink px-3 py-1 text-xs font-medium text-dark"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => setSizes((prev) => prev.filter((item) => item !== s))}
                      aria-label={`${t.common.delete}: ${s}`}
                      className="text-gray-border hover:text-danger cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <Button
            type="button"
            variant="secondary"
            disabled={colors.length === 0 || sizes.length === 0}
            onClick={generateVariantMatrix}
          >
            {t.admin.productEditor.generateGridBtn}
          </Button>
        </div>

        {variants.length === 0 ? (
          <p className="text-sm text-gray-text">{t.admin.productEditor.noVariantsYet}</p>
        ) : (
          <div className="overflow-x-auto rounded-[12px] border border-light-pink">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-light-pink bg-cream/70">
                  <th className="px-3 py-2.5 text-xs font-semibold uppercase text-gray-text">
                    {t.admin.productEditor.colColor}
                  </th>
                  <th className="px-3 py-2.5 text-xs font-semibold uppercase text-gray-text">
                    {t.admin.productEditor.colSize}
                  </th>
                  <th className="px-3 py-2.5 text-xs font-semibold uppercase text-gray-text min-w-[160px]">
                    {t.admin.productEditor.colSku}
                  </th>
                  <th className="px-3 py-2.5 text-xs font-semibold uppercase text-gray-text w-28">
                    {t.admin.productEditor.colStock}
                  </th>
                  <th className="px-3 py-2.5 text-xs font-semibold uppercase text-gray-text">
                    {t.admin.productEditor.colArchived}
                  </th>
                  <th className="px-3 py-2.5 text-right text-xs font-semibold uppercase text-gray-text">
                    {t.admin.productsPage.colActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-pink/70">
                {variants.map((v, idx) => (
                  <tr key={`${v.color}-${v.size}-${idx}`} className={v.isArchived ? 'opacity-60' : ''}>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-gray-border/40 shrink-0"
                          style={{ backgroundColor: v.colorHex ?? '#F8C8DC' }}
                          aria-hidden="true"
                        />
                        {v.color}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">{v.size}</td>
                    <td className="px-3 py-2.5">
                      <Input
                        value={v.sku}
                        error={errors[`variants.${idx}.sku`]}
                        onChange={(e) =>
                          updateVariant(idx, { sku: e.target.value.toUpperCase() })
                        }
                        className="h-9 text-xs font-mono"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <Input
                        type="number"
                        min={0}
                        value={v.stock}
                        error={errors[`variants.${idx}.stock`]}
                        onChange={(e) =>
                          updateVariant(idx, {
                            stock: Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0),
                          })
                        }
                        className="h-9 text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge variant={v.isArchived ? 'neutral' : 'success'}>
                        {v.isArchived
                          ? t.admin.productEditor.archivedTag
                          : t.admin.productEditor.activeTag}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={
                          v.inOrders
                            ? v.isArchived
                              ? t.admin.productEditor.restoreVariant
                              : t.admin.productEditor.archiveVariant
                            : t.admin.productEditor.removeVariant
                        }
                        onClick={() => removeOrArchiveVariant(idx)}
                      >
                        {v.inOrders ? (
                          v.isArchived ? (
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Archive className="h-4 w-4" aria-hidden="true" />
                          )
                        ) : (
                          <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 4: Size Guide (cm, optional) */}
      <section className="rounded-[16px] bg-surface p-5 sm:p-6 shadow-soft border border-light-pink space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-dark">
            {t.admin.productEditor.sizeGuideSection}
          </h2>
          <Button type="button" variant="outline" size="sm" onClick={addSizeGuideRow}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.admin.productEditor.addSizeRow}
          </Button>
        </div>

        {sizeGuideRows.length > 0 && (
          <div className="overflow-x-auto rounded-[12px] border border-light-pink">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-light-pink bg-cream/70">
                  <th className="px-3 py-2 text-xs font-semibold uppercase text-gray-text min-w-[90px]">
                    {t.admin.productEditor.colSizeName}
                  </th>
                  <th className="px-3 py-2 text-xs font-semibold uppercase text-gray-text min-w-[100px]">
                    {t.admin.productEditor.colChest}
                  </th>
                  <th className="px-3 py-2 text-xs font-semibold uppercase text-gray-text min-w-[100px]">
                    {t.admin.productEditor.colWaist}
                  </th>
                  <th className="px-3 py-2 text-xs font-semibold uppercase text-gray-text min-w-[100px]">
                    {t.admin.productEditor.colHips}
                  </th>
                  <th className="px-3 py-2 text-xs font-semibold uppercase text-gray-text min-w-[100px]">
                    {t.admin.productEditor.colLength}
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-gray-text">
                    {t.admin.productsPage.colActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-pink/70">
                {sizeGuideRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <Input
                        value={row.size}
                        placeholder="S"
                        onChange={(e) => updateSizeGuideRow(idx, { size: e.target.value })}
                        className="h-9 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={row.chest ?? ''}
                        placeholder="84-88"
                        onChange={(e) => updateSizeGuideRow(idx, { chest: e.target.value })}
                        className="h-9 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={row.waist ?? ''}
                        placeholder="64-68"
                        onChange={(e) => updateSizeGuideRow(idx, { waist: e.target.value })}
                        className="h-9 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={row.hips ?? ''}
                        placeholder="90-94"
                        onChange={(e) => updateSizeGuideRow(idx, { hips: e.target.value })}
                        className="h-9 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={row.length ?? ''}
                        placeholder="112"
                        onChange={(e) => updateSizeGuideRow(idx, { length: e.target.value })}
                        className="h-9 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={t.admin.productEditor.removeSizeRow}
                        onClick={() => removeSizeGuideRow(idx)}
                      >
                        <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link
          to="/admin/products"
          className="inline-flex h-11 items-center justify-center rounded-[12px] border border-gray-border/50 bg-surface px-5 text-sm font-medium text-dark hover:border-dark hover:bg-cream transition-colors"
        >
          {t.common.cancel}
        </Link>
        <Button type="submit" isLoading={saveMutation.isPending || uploadingImages}>
          {t.admin.productEditor.savePublishBtn}
        </Button>
      </div>
    </form>
  );
}
