import { useMemo, useState, type FormEvent } from 'react';
import {
  AUDIENCES,
  formatPrice,
  type Audience,
  type ProductSort,
  type PublicCategoryDto,
  type ShopFacetsDto,
} from '@bella/shared';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  Drawer,
  Pagination,
  ProductCard,
  ProductCardSkeleton,
  Select,
} from '../components/ui';
import { formatMessage, t } from '../i18n';
import { cn } from '../lib/cn';
import { fetchPublicCategories, fetchPublicProducts } from '../lib/storefrontApi';

interface FilterPanelProps {
  categories: PublicCategoryDto[];
  facets: ShopFacetsDto;
  category: string;
  audience: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  color: string;
  inStock: boolean;
  discount: boolean;
  onUpdate: (updates: Record<string, string | undefined>) => void;
  onClearAll: () => void;
  hasActiveFilters: boolean;
}

function FilterPanel({
  categories,
  facets,
  category,
  audience,
  minPrice,
  maxPrice,
  size,
  color,
  inStock,
  discount,
  onUpdate,
  onClearAll,
  hasActiveFilters,
}: FilterPanelProps) {
  const applyPrice = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nextMin = String(formData.get('minPrice') ?? '').trim();
    const nextMax = String(formData.get('maxPrice') ?? '').trim();
    onUpdate({
      minPrice: nextMin || undefined,
      maxPrice: nextMax || undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Category */}
      <div>
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wide text-gray-text mb-2.5">
          {t.shop.filterCategory}
        </h3>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onUpdate({ category: undefined })}
            className={cn(
              'rounded-[10px] px-3 py-2 text-left text-sm transition-colors cursor-pointer',
              !category
                ? 'bg-light-pink font-medium text-dark'
                : 'text-gray-text hover:bg-light-pink/40 hover:text-dark',
            )}
          >
            {t.shop.filterAllCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onUpdate({ category: cat.slug })}
              className={cn(
                'flex items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                category === cat.slug
                  ? 'bg-light-pink font-medium text-dark'
                  : 'text-gray-text hover:bg-light-pink/40 hover:text-dark',
              )}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-xs text-gray-text shrink-0">{cat.productsCount}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Audience */}
      <div>
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wide text-gray-text mb-2.5">
          {t.shop.filterAudience}
        </h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onUpdate({ audience: undefined })}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              !audience
                ? 'border-dark bg-dark text-surface'
                : 'border-gray-border/40 bg-surface text-dark hover:bg-light-pink/50',
            )}
          >
            {t.shop.filterAllAudiences}
          </button>
          {AUDIENCES.map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => onUpdate({ audience: audience === aud ? undefined : aud })}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                audience === aud
                  ? 'border-dark bg-dark text-surface'
                  : 'border-gray-border/40 bg-surface text-dark hover:bg-light-pink/50',
              )}
            >
              {t.admin.audienceLabels[aud]}
            </button>
          ))}
        </div>
      </div>

      {/* Effective price range */}
      <form key={`${minPrice}-${maxPrice}`} onSubmit={applyPrice}>
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wide text-gray-text mb-2.5">
          {t.shop.filterPrice}
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            name="minPrice"
            min={0}
            inputMode="numeric"
            defaultValue={minPrice}
            placeholder={t.shop.minPricePlaceholder}
            aria-label={t.shop.minPricePlaceholder}
            className="h-9 w-full min-w-0 rounded-[10px] border border-gray-border/40 bg-surface px-2.5 text-sm text-dark placeholder:text-gray-text focus:border-dark focus:outline-none"
          />
          <span className="text-gray-text text-xs">–</span>
          <input
            type="number"
            name="maxPrice"
            min={0}
            inputMode="numeric"
            defaultValue={maxPrice}
            placeholder={t.shop.maxPricePlaceholder}
            aria-label={t.shop.maxPricePlaceholder}
            className="h-9 w-full min-w-0 rounded-[10px] border border-gray-border/40 bg-surface px-2.5 text-sm text-dark placeholder:text-gray-text focus:border-dark focus:outline-none"
          />
        </div>
        <Button type="submit" variant="outline" size="sm" fullWidth className="mt-2">
          {t.shop.applyFilters}
        </Button>
      </form>

      {/* Size */}
      {facets.sizes.length > 0 && (
        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-wide text-gray-text mb-2.5">
            {t.shop.filterSize}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((s) => {
              const active = size.toLowerCase() === s.toLowerCase();
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdate({ size: active ? undefined : s })}
                  className={cn(
                    'min-w-[40px] rounded-[10px] border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-dark bg-dark text-surface'
                      : 'border-gray-border/40 bg-surface text-dark hover:bg-light-pink/50',
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color */}
      {facets.colors.length > 0 && (
        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-wide text-gray-text mb-2.5">
            {t.shop.filterColor}
          </h3>
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c) => {
              const active = color.toLowerCase() === c.name.toLowerCase();
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onUpdate({ color: active ? undefined : c.name })}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-dark bg-dark text-surface'
                      : 'border-gray-border/40 bg-surface text-dark hover:bg-light-pink/50',
                  )}
                >
                  {c.hex && (
                    <span
                      className="h-3 w-3 rounded-full border border-dark/20 shrink-0"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Availability & Discounts */}
      <div className="space-y-2.5 border-t border-light-pink pt-4">
        <label className="flex items-center gap-2.5 text-sm text-dark cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => onUpdate({ inStock: e.target.checked ? 'true' : undefined })}
            className="h-4 w-4 rounded accent-dark"
          />
          <span>{t.shop.filterInStock}</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-dark cursor-pointer">
          <input
            type="checkbox"
            checked={discount}
            onChange={(e) => onUpdate({ discount: e.target.checked ? 'true' : undefined })}
            className="h-4 w-4 rounded accent-dark"
          />
          <span>{t.shop.filterDiscount}</span>
        </label>
      </div>

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" fullWidth onClick={onClearAll}>
          <X className="h-4 w-4" aria-hidden="true" />
          {t.shop.clearFilters}
        </Button>
      )}
    </div>
  );
}

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';
  const audience = searchParams.get('audience') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const size = searchParams.get('size') ?? '';
  const color = searchParams.get('color') ?? '';
  const inStock = searchParams.get('inStock') === 'true';
  const discount = searchParams.get('discount') === 'true';
  const sort = (searchParams.get('sort') as ProductSort | null) ?? 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const updateParams = (updates: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next, { replace: false });
  };

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    if (sort !== 'newest') next.set('sort', sort);
    setSearchParams(next);
    setDrawerOpen(false);
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const trimmed = String(formData.get('search') ?? '').trim();
    updateParams({ search: trimmed || undefined });
  };

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
    staleTime: 2 * 60 * 1000,
  });

  const queryPayload = useMemo(
    () => ({
      search: search || undefined,
      category: category || undefined,
      audience: (AUDIENCES.includes(audience as Audience) ? audience : undefined) as
        | Audience
        | undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      size: size || undefined,
      color: color || undefined,
      inStock: inStock ? 'true' : undefined,
      discount: discount ? 'true' : undefined,
      sort,
      page,
      limit: 12,
    }),
    [search, category, audience, minPrice, maxPrice, size, color, inStock, discount, sort, page],
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-products', queryPayload],
    queryFn: () => fetchPublicProducts(queryPayload),
  });

  const items = data?.data.items ?? [];
  const facets = data?.data.facets ?? { sizes: [], colors: [] };
  const total = data?.meta?.total ?? 0;
  const limit = data?.meta?.limit ?? 12;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const activeChips: Array<{ key: string; label: string; remove: () => void }> = [];
  if (search) {
    activeChips.push({
      key: 'search',
      label: `${t.shop.chipSearch}: ${search}`,
      remove: () => updateParams({ search: undefined }),
    });
  }
  if (category) {
    const catName = categories.find((c) => c.slug === category)?.name ?? category;
    activeChips.push({
      key: 'category',
      label: catName,
      remove: () => updateParams({ category: undefined }),
    });
  }
  if (audience && AUDIENCES.includes(audience as Audience)) {
    activeChips.push({
      key: 'audience',
      label: t.admin.audienceLabels[audience as Audience],
      remove: () => updateParams({ audience: undefined }),
    });
  }
  if (minPrice) {
    activeChips.push({
      key: 'minPrice',
      label: `${t.shop.chipMinPrice}: ${formatPrice(Number(minPrice))}`,
      remove: () => updateParams({ minPrice: undefined }),
    });
  }
  if (maxPrice) {
    activeChips.push({
      key: 'maxPrice',
      label: `${t.shop.chipMaxPrice}: ${formatPrice(Number(maxPrice))}`,
      remove: () => updateParams({ maxPrice: undefined }),
    });
  }
  if (size) {
    activeChips.push({
      key: 'size',
      label: `${t.shop.filterSize}: ${size}`,
      remove: () => updateParams({ size: undefined }),
    });
  }
  if (color) {
    activeChips.push({
      key: 'color',
      label: `${t.shop.filterColor}: ${color}`,
      remove: () => updateParams({ color: undefined }),
    });
  }
  if (inStock) {
    activeChips.push({
      key: 'inStock',
      label: t.shop.chipInStock,
      remove: () => updateParams({ inStock: undefined }),
    });
  }
  if (discount) {
    activeChips.push({
      key: 'discount',
      label: t.shop.chipDiscount,
      remove: () => updateParams({ discount: undefined }),
    });
  }

  const filterCount = activeChips.length;

  const sortOptions = [
    { value: 'newest', label: t.shop.sortNewest },
    { value: 'price_asc', label: t.shop.sortPriceAsc },
    { value: 'price_desc', label: t.shop.sortPriceDesc },
    { value: 'popular', label: t.shop.sortPopular },
  ];

  const filterPanelProps: FilterPanelProps = {
    categories,
    facets,
    category,
    audience,
    minPrice,
    maxPrice,
    size,
    color,
    inStock,
    discount,
    onUpdate: (updates) => updateParams(updates),
    onClearAll: clearAllFilters,
    hasActiveFilters: filterCount > 0,
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-dark sm:text-4xl">{t.shop.title}</h1>
        <p className="mt-1.5 text-sm text-gray-text">{t.shop.subtitle}</p>
      </div>

      {/* Top toolbar: search, mobile filter button, sort */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          key={search}
          onSubmit={handleSearchSubmit}
          role="search"
          className="flex flex-1 max-w-md gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-border"
              aria-hidden="true"
            />
            <input
              type="search"
              name="search"
              defaultValue={search}
              placeholder={t.shop.searchPlaceholder}
              aria-label={t.shop.searchPlaceholder}
              className="h-10 w-full rounded-[12px] border border-gray-border/40 bg-surface pl-9 pr-3 text-sm text-dark placeholder:text-gray-text focus:border-dark focus:outline-none"
            />
          </div>
          <Button type="submit" variant="outline" size="sm" className="h-10 shrink-0">
            {t.shop.searchSubmit}
          </Button>
        </form>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden h-10 shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{t.shop.openFilters}</span>
            {filterCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-dark px-1.5 text-[11px] font-semibold text-surface">
                {filterCount}
              </span>
            )}
          </Button>

          <div className="w-full sm:w-56">
            <Select
              aria-label={t.shop.sortLabel}
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              options={sortOptions}
              className="h-10"
            />
          </div>
        </div>
      </div>

      <div className="flex gap-8 items-start">
        {/* Desktop filter sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft sticky top-24">
          <FilterPanel {...filterPanelProps} />
        </aside>

        {/* Product results */}
        <div className="flex-1 min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-gray-text">
              {isLoading ? t.common.loading : formatMessage(t.shop.resultsCount, { total })}
            </p>
          </div>

          {activeChips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.remove}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-pink px-3 py-1 text-xs font-medium text-dark hover:bg-soft-pink transition-colors cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-gray-text underline underline-offset-2 hover:text-dark cursor-pointer"
              >
                {t.shop.clearFilters}
              </button>
            </div>
          )}

          {isError ? (
            <div className="rounded-[16px] border border-light-pink bg-surface p-8 text-center shadow-soft">
              <p className="text-sm text-dark font-medium">{t.shop.loadError}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => refetch()}>
                {t.common.errorRetry}
              </Button>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 lg:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-[16px] border border-light-pink bg-surface px-6 py-14 text-center shadow-soft">
              <h2 className="text-xl font-semibold text-dark">{t.shop.emptyTitle}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-gray-text">{t.shop.emptyDesc}</p>
              {filterCount > 0 && (
                <Button variant="primary" size="sm" className="mt-5" onClick={clearAllFilters}>
                  {t.shop.clearFilters}
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 lg:gap-5">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8">
                  <Pagination
                    page={page}
                    totalPages={totalPages}
                    onPageChange={(nextPage) => {
                      updateParams({ page: nextPage > 1 ? String(nextPage) : undefined }, false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t.shop.filtersTitle}
        side="left"
      >
        <FilterPanel {...filterPanelProps} />
        <div className="mt-6 border-t border-light-pink pt-4">
          <Button variant="primary" fullWidth onClick={() => setDrawerOpen(false)}>
            {formatMessage(t.shop.resultsCount, { total })}
          </Button>
        </div>
      </Drawer>
    </div>
  );
}
