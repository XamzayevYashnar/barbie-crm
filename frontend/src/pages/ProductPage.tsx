import { useMemo, useState, type FormEvent } from 'react';
import { formatPrice } from '@bella/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Heart, Minus, Plus, Ruler, ShoppingBag, Star, Truck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import {
  Badge,
  Button,
  buttonVariants,
  Modal,
  Pagination,
  ProductCard,
  Skeleton,
  useToast,
} from '../components/ui';
import { formatMessage, t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';
import { cn } from '../lib/cn';
import { getOptimizedImageUrl, getResponsiveImageSrcSet } from '../lib/image';
import { createProductReviewApi } from '../lib/shoppingApi';
import {
  fetchPublicProductBySlug,
  fetchPublicProductReviews,
  fetchPublicSettings,
} from '../lib/storefrontApi';
import { useWishlist } from '../wishlist/useWishlist';

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} / 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            'h-4 w-4',
            star <= Math.round(rating) ? 'fill-dark text-dark' : 'text-gray-border/40',
          )}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ProductPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist, isToggling } = useWishlist();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [selection, setSelection] = useState<{
    slug: string;
    color: string;
    size: string;
    imageIndex: number;
    reviewsPage: number;
  }>({ slug, color: '', size: '', imageIndex: 0, reviewsPage: 1 });
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const currentSelection =
    selection.slug === slug
      ? selection
      : { slug, color: '', size: '', imageIndex: 0, reviewsPage: 1 };
  const reviewsPage = currentSelection.reviewsPage;

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: product,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['public-product', slug],
    queryFn: () => fetchPublicProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const { data: reviewsResponse } = useQuery({
    queryKey: ['public-product-reviews', product?.id, reviewsPage],
    queryFn: () => fetchPublicProductReviews(product!.id, reviewsPage, 5),
    enabled: Boolean(product?.id),
  });

  const colors = useMemo(() => {
    if (!product) return [];
    const map = new Map<string, { name: string; hex: string | null; hasStock: boolean }>();
    for (const v of product.variants) {
      const key = v.color.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { name: v.color, hex: v.colorHex, hasStock: v.stock > 0 });
      } else {
        if (!existing.hex && v.colorHex) existing.hex = v.colorHex;
        if (v.stock > 0) existing.hasStock = true;
      }
    }
    return Array.from(map.values());
  }, [product]);

  const sizes = useMemo(() => {
    if (!product) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const v of product.variants) {
      const key = v.size.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(v.size);
      }
    }
    return list;
  }, [product]);

  const defaultVariant = useMemo(() => {
    if (!product) return undefined;
    return product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  }, [product]);

  const selectedColor = currentSelection.color || defaultVariant?.color || '';
  const selectedSize =
    currentSelection.color !== '' ? currentSelection.size : (defaultVariant?.size ?? '');
  const activeImageIndex = currentSelection.imageIndex;

  // Filter gallery images to follow selected color (color-linked first, then general images)
  const galleryImages = useMemo(() => {
    if (!product || product.images.length === 0) return [];
    if (!selectedColor) return product.images;
    const colorMatches = product.images.filter(
      (img) => img.color?.toLowerCase() === selectedColor.toLowerCase(),
    );
    const general = product.images.filter((img) => !img.color);
    const others = product.images.filter(
      (img) => img.color && img.color.toLowerCase() !== selectedColor.toLowerCase(),
    );
    if (colorMatches.length > 0) {
      return [...colorMatches, ...general, ...others];
    }
    return product.images;
  }, [product, selectedColor]);

  const handleSelectColor = (colorName: string) => {
    if (!product) return;
    const exactMatch = product.variants.find(
      (v) =>
        v.color.toLowerCase() === colorName.toLowerCase() &&
        v.size.toLowerCase() === selectedSize.toLowerCase() &&
        v.stock > 0,
    );
    const nextSize = exactMatch
      ? selectedSize
      : (product.variants.find(
          (v) => v.color.toLowerCase() === colorName.toLowerCase() && v.stock > 0,
        )?.size ?? '');
    setSelection({
      slug,
      color: colorName,
      size: nextSize,
      imageIndex: 0,
      reviewsPage: currentSelection.reviewsPage,
    });
  };

  const handleSelectSize = (sizeValue: string) => {
    setSelection({
      slug,
      color: selectedColor,
      size: sizeValue,
      imageIndex: currentSelection.imageIndex,
      reviewsPage: currentSelection.reviewsPage,
    });
  };

  const setActiveImageIndex = (index: number) => {
    setSelection({
      slug,
      color: currentSelection.color,
      size: currentSelection.size,
      imageIndex: index,
      reviewsPage: currentSelection.reviewsPage,
    });
  };

  const setReviewsPage = (nextPage: number) => {
    setSelection({
      slug,
      color: currentSelection.color,
      size: currentSelection.size,
      imageIndex: currentSelection.imageIndex,
      reviewsPage: nextPage,
    });
  };

  const selectedVariant = useMemo(() => {
    if (!product || !selectedColor || !selectedSize) return null;
    return (
      product.variants.find(
        (v) =>
          v.color.toLowerCase() === selectedColor.toLowerCase() &&
          v.size.toLowerCase() === selectedSize.toLowerCase(),
      ) ?? null
    );
  }, [product, selectedColor, selectedSize]);

  const reviewMutation = useMutation({
    mutationFn: () =>
      createProductReviewApi(product!.id, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      }),
    onSuccess: () => {
      setReviewComment('');
      setReviewSubmitted(true);
      toast.success(t.product.reviewSubmitted);
      void qc.invalidateQueries({ queryKey: ['public-product-reviews', product?.id] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    },
  });

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!product || reviewComment.trim().length < 5) {
      toast.error("Fikr kamida 5 ta belgidan iborat bo'lishi kerak");
      return;
    }
    reviewMutation.mutate();
  };

  const handleAddToCart = async () => {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    setAddingToCart(true);
    try {
      const safeQty = Math.min(quantity, selectedVariant.stock);
      await addItem(selectedVariant.id, safeQty, selectedVariant.stock);
      toast.success(t.product.addedToCart);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    } finally {
      setAddingToCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!user) {
      toast.info(t.product.loginForWishlist);
      navigate('/login');
      return;
    }
    try {
      const added = await toggleWishlist(product.id);
      toast.success(added ? t.product.addedToWishlist : t.product.removedFromWishlist);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-4 w-48 mb-6" />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <Skeleton className="aspect-[3/4] w-full rounded-[16px]" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold text-dark">{t.product.notFoundTitle}</h1>
        <p className="mt-3 text-sm text-gray-text">{t.product.notFoundDesc}</p>
        <Link to="/shop" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.product.backToShop}
        </Link>
      </div>
    );
  }

  const hasDiscount = product.discountPrice !== null && product.discountPrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - (product.discountPrice ?? 0)) / product.price) * 100)
    : 0;
  const lowStockThreshold = settings?.lowStockThreshold ?? 3;
  const activeImage = galleryImages[activeImageIndex] ?? galleryImages[0] ?? null;
  const reviews = reviewsResponse?.data.items ?? [];
  const reviewMeta = reviewsResponse?.meta;
  const reviewTotalPages =
    reviewMeta?.total !== undefined && reviewMeta?.limit
      ? Math.max(1, Math.ceil(reviewMeta.total / reviewMeta.limit))
      : 1;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-gray-text">
        <Link to="/" className="hover:text-dark transition-colors">
          {t.product.breadcrumbHome}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link to="/shop" className="hover:text-dark transition-colors">
          {t.product.breadcrumbShop}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link
          to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
          className="hover:text-dark transition-colors"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-dark truncate max-w-[200px] sm:max-w-none">{product.name}</span>
      </nav>

      {/* Main layout */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">
        {/* Gallery */}
        <div className="min-w-0">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[16px] bg-light-pink/40 shadow-soft">
            {activeImage ? (
              <img
                src={getOptimizedImageUrl(activeImage.url, 900)}
                srcSet={getResponsiveImageSrcSet(activeImage.url, [480, 720, 1080])}
                sizes="(max-width: 767px) 100vw, 50vw"
                alt={activeImage.altText ?? product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-base font-heading text-gray-text">
                {t.brand.name}
              </div>
            )}
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              {hasDiscount && <Badge variant="danger">-{discountPercent}%</Badge>}
              {!product.inStock && <Badge variant="neutral">{t.product.stockOut}</Badge>}
            </div>
          </div>

          {galleryImages.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`${product.name} ${idx + 1}`}
                  className={cn(
                    'relative h-20 w-16 shrink-0 overflow-hidden rounded-[10px] border-2 bg-light-pink/30 transition-all cursor-pointer',
                    idx === activeImageIndex ? 'border-dark' : 'border-transparent opacity-75 hover:opacity-100',
                  )}
                >
                  <img
                    src={getOptimizedImageUrl(img.url, 200)}
                    alt={img.altText ?? `${product.name} ${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product details */}
        <div className="min-w-0 flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge variant="pink">{product.category.name}</Badge>
              <Badge variant="neutral">{t.admin.audienceLabels[product.audience]}</Badge>
            </div>
            <h1 className="text-2xl font-semibold text-dark sm:text-3xl lg:text-4xl leading-tight">
              {product.name}
            </h1>
            {product.reviewSummary.count > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <StarRow rating={product.reviewSummary.averageRating} />
                <span className="text-sm font-medium text-dark">
                  {product.reviewSummary.averageRating}
                </span>
                <span className="text-xs text-gray-text">
                  ({formatMessage(t.product.reviewsCount, { count: product.reviewSummary.count })})
                </span>
              </div>
            )}
          </div>

          {/* Price */}
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-semibold text-dark sm:text-3xl">
              {formatPrice(hasDiscount ? (product.discountPrice ?? product.price) : product.price)}
            </span>
            {hasDiscount && (
              <span className="text-base text-gray-text line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>

          {/* Color picker */}
          {colors.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm">
                <span className="font-medium text-dark">{t.product.colorLabel}:</span>
                <span className="text-gray-text">{selectedColor || '—'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => {
                  const isSelected = selectedColor.toLowerCase() === c.name.toLowerCase();
                  return (
                    <button
                      key={c.name}
                      type="button"
                      disabled={!c.hasStock}
                      onClick={() => handleSelectColor(c.name)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
                        c.hasStock ? 'cursor-pointer' : 'cursor-not-allowed opacity-45 line-through',
                        isSelected
                          ? 'border-dark bg-dark text-surface'
                          : 'border-gray-border/40 bg-surface text-dark hover:border-dark',
                      )}
                    >
                      {c.hex && (
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-dark/20 shrink-0"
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

          {/* Size picker */}
          {sizes.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-dark">{t.product.sizeLabel}:</span>
                  <span className="text-gray-text">{selectedSize || '—'}</span>
                </div>
                {product.sizeGuide && product.sizeGuide.rows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-dark underline underline-offset-4 decoration-soft-pink decoration-2 hover:text-dark/80 cursor-pointer"
                  >
                    <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.product.sizeGuideBtn}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const variantForSize = product.variants.find(
                    (v) =>
                      v.color.toLowerCase() === selectedColor.toLowerCase() &&
                      v.size.toLowerCase() === s.toLowerCase(),
                  );
                  const available = Boolean(variantForSize && variantForSize.stock > 0);
                  const isSelected = selectedSize.toLowerCase() === s.toLowerCase();

                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!available}
                      onClick={() => handleSelectSize(s)}
                      className={cn(
                        'min-w-[48px] rounded-[12px] border px-3.5 py-2 text-sm font-medium transition-colors',
                        available
                          ? 'cursor-pointer'
                          : 'cursor-not-allowed border-gray-border/25 bg-cream text-gray-border/70 line-through',
                        isSelected && available
                          ? 'border-dark bg-dark text-surface'
                          : available
                            ? 'border-gray-border/40 bg-surface text-dark hover:border-dark'
                            : '',
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex h-11 items-center rounded-[12px] border border-gray-border/50 bg-surface">
                <button
                  type="button"
                  aria-label="Kamaytirish"
                  disabled={!selectedVariant || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-full w-10 items-center justify-center text-dark hover:bg-cream rounded-l-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[36px] text-center text-sm font-medium text-dark tabular-nums">
                  {selectedVariant ? Math.min(quantity, Math.max(1, selectedVariant.stock)) : quantity}
                </span>
                <button
                  type="button"
                  aria-label="Oshirish"
                  disabled={!selectedVariant || quantity >= selectedVariant.stock}
                  onClick={() =>
                    setQuantity((q) =>
                      selectedVariant ? Math.min(selectedVariant.stock, q + 1) : q + 1,
                    )
                  }
                  className="flex h-full w-10 items-center justify-center text-dark hover:bg-cream rounded-r-[12px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <Button
                size="lg"
                className="flex-1 min-w-[180px]"
                isLoading={addingToCart}
                disabled={!selectedVariant || selectedVariant.stock <= 0}
                onClick={handleAddToCart}
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {t.product.addToCart}
              </Button>

              <Button
                variant="outline"
                size="lg"
                aria-label={
                  isWishlisted(product.id)
                    ? t.product.removeFromWishlist
                    : t.product.addToWishlist
                }
                disabled={isToggling}
                onClick={handleToggleWishlist}
                className="px-3.5"
              >
                <Heart
                  className={cn(
                    'h-5 w-5',
                    isWishlisted(product.id) ? 'fill-dark text-dark' : 'text-dark',
                  )}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </div>

          {/* Stock & SKU */}
          <div className="rounded-[14px] border border-light-pink bg-surface p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              {selectedVariant ? (
                selectedVariant.stock === 0 ? (
                  <Badge variant="neutral">{t.product.stockOut}</Badge>
                ) : selectedVariant.stock <= lowStockThreshold ? (
                  <Badge variant="warning">
                    {formatMessage(t.product.stockLow, { count: selectedVariant.stock })}
                  </Badge>
                ) : (
                  <Badge variant="success">{t.product.stockAvailable}</Badge>
                )
              ) : !product.inStock ? (
                <Badge variant="neutral">{t.product.stockOut}</Badge>
              ) : (
                <span className="text-xs text-gray-text">{t.product.selectVariantHint}</span>
              )}
              {selectedVariant && (
                <span className="text-xs text-gray-text">
                  {t.product.skuLabel}: {selectedVariant.sku}
                </span>
              )}
            </div>

            {settings && (
              <div className="flex items-start gap-2 border-t border-light-pink/70 pt-2.5 text-xs text-gray-text">
                <Truck className="h-4 w-4 shrink-0 mt-0.5 text-gray-border" aria-hidden="true" />
                <div>
                  <p>{formatMessage(t.product.deliveryInfo, { fee: formatPrice(settings.deliveryFee) })}</p>
                  {settings.freeDeliveryThreshold > 0 && (
                    <p className="mt-0.5">
                      {formatMessage(t.product.freeDeliveryFrom, {
                        amount: formatPrice(settings.freeDeliveryThreshold),
                      })}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="border-t border-light-pink pt-4">
            <h2 className="font-sans text-sm font-semibold text-dark mb-2">
              {t.product.descriptionTitle}
            </h2>
            <p className="text-sm text-gray-text leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-12 border-t border-light-pink pt-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold text-dark">{t.product.reviewsTitle}</h2>
          {product.reviewSummary.count > 0 && (
            <div className="flex items-center gap-2">
              <StarRow rating={product.reviewSummary.averageRating} />
              <span className="text-sm font-semibold text-dark">
                {product.reviewSummary.averageRating}
              </span>
              <span className="text-xs text-gray-text">
                ({formatMessage(t.product.reviewsCount, { count: product.reviewSummary.count })})
              </span>
            </div>
          )}
        </div>

        {reviews.length === 0 ? (
          <p className="rounded-[16px] border border-light-pink bg-surface p-6 text-sm text-gray-text text-center">
            {t.product.noReviews}
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-dark">{review.authorName}</span>
                    <StarRow rating={review.rating} />
                  </div>
                  <time className="text-xs text-gray-text">
                    {new Date(review.createdAt).toLocaleDateString('uz-UZ')}
                  </time>
                </div>
                <p className="text-sm text-gray-text leading-relaxed">{review.comment}</p>
              </article>
            ))}

            {reviewTotalPages > 1 && (
              <div className="pt-4">
                <Pagination
                  page={reviewsPage}
                  totalPages={reviewTotalPages}
                  onPageChange={setReviewsPage}
                />
              </div>
            )}
          </div>
        )}

        {/* Write a review (CUSTOMER only, backend verifies delivered order) */}
        {user?.role === 'CUSTOMER' && (
          <div className="mt-6 rounded-[16px] border border-light-pink bg-surface p-5 shadow-soft">
            <h3 className="font-sans text-base font-semibold text-dark mb-3">
              {t.product.writeReviewTitle}
            </h3>
            {reviewSubmitted ? (
              <p className="rounded-[12px] bg-success-bg p-3.5 text-sm text-success">
                {t.product.reviewSubmitted}
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div>
                  <span className="block text-xs font-medium text-gray-text mb-1.5">
                    {t.product.ratingLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} yulduz`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={cn(
                            'h-5 w-5',
                            star <= reviewRating
                              ? 'fill-dark text-dark'
                              : 'text-gray-border/50',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="review-comment" className="block text-xs font-medium text-gray-text mb-1.5">
                    {t.product.commentLabel}
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={t.product.commentPlaceholder}
                    className="w-full rounded-[12px] border border-gray-border/50 bg-surface px-3.5 py-2.5 text-sm text-dark placeholder:text-gray-text/70 focus:border-dark focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-gray-text">{t.product.reviewRequiresDelivery}</span>
                  <Button type="submit" size="sm" isLoading={reviewMutation.isPending}>
                    {t.product.submitReview}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Related products */}
      {product.relatedProducts.length > 0 && (
        <section className="mt-12 border-t border-light-pink pt-8">
          <h2 className="mb-5 text-2xl font-semibold text-dark">{t.product.relatedTitle}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {product.relatedProducts.map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      )}

      {/* Size guide modal */}
      {product.sizeGuide && (
        <Modal
          isOpen={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          title={t.product.sizeGuideTitle}
          size="md"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-light-pink text-xs uppercase text-gray-text">
                  <th className="py-2 pr-3 font-medium">{t.product.colSize}</th>
                  <th className="py-2 px-3 font-medium">{t.product.colChest}</th>
                  <th className="py-2 px-3 font-medium">{t.product.colWaist}</th>
                  <th className="py-2 px-3 font-medium">{t.product.colHips}</th>
                  <th className="py-2 pl-3 font-medium">{t.product.colLength}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-pink/60">
                {product.sizeGuide.rows.map((row, idx) => (
                  <tr key={`${row.size}-${idx}`}>
                    <td className="py-2.5 pr-3 font-medium text-dark">{row.size}</td>
                    <td className="py-2.5 px-3 text-gray-text">{row.chest || '—'}</td>
                    <td className="py-2.5 px-3 text-gray-text">{row.waist || '—'}</td>
                    <td className="py-2.5 px-3 text-gray-text">{row.hips || '—'}</td>
                    <td className="py-2.5 pl-3 text-gray-text">{row.length || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
