import { formatPrice, type ProductCardDto } from '@bella/shared';
import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { t } from '../../i18n';
import { cn } from '../../lib/cn';
import { getOptimizedImageUrl, getResponsiveImageSrcSet } from '../../lib/image';
import { useWishlist } from '../../wishlist/useWishlist';
import { Badge } from './Badge';
import { useToast } from './Toast';

export interface ProductCardProps {
  product: ProductCardDto;
  className?: string;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const { user } = useAuth();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();
  const saved = isWishlisted(product.id);

  const hasDiscount = product.discountPrice !== null && product.discountPrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - (product.discountPrice ?? 0)) / product.price) * 100)
    : 0;

  const handleWishlistClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.info(t.product.loginForWishlist);
      return;
    }
    try {
      const added = await toggleWishlist(product.id);
      toast.success(added ? t.product.addedToWishlist : t.product.removedFromWishlist);
    } catch {
      toast.error(t.common.unexpectedError);
    }
  };

  return (
    <Link
      to={`/products/${product.slug}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-[16px] bg-surface shadow-soft',
        'transition-transform duration-200 hover:-translate-y-0.5',
        className,
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-light-pink/40">
        {product.imageUrl ? (
          <img
            src={getOptimizedImageUrl(product.imageUrl, 600)}
            srcSet={getResponsiveImageSrcSet(product.imageUrl, [360, 600, 900])}
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-gray-text">
            {t.brand.name}
          </div>
        )}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {hasDiscount && <Badge variant="danger">-{discountPercent}%</Badge>}
          {product.badge && <Badge variant="pink">{product.badge}</Badge>}
          {!product.inStock && <Badge variant="neutral">{t.common.outOfStock}</Badge>}
        </div>
        {user && (
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={saved ? t.product.removeFromWishlist : t.product.addToWishlist}
            className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-dark shadow-soft hover:bg-surface transition-colors cursor-pointer"
          >
            <Heart
              className={cn('h-4 w-4', saved ? 'fill-dark text-dark' : 'text-dark')}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        {product.categoryName && (
          <span className="text-xs text-gray-text truncate">{product.categoryName}</span>
        )}
        <h3 className="font-sans text-sm font-medium text-dark line-clamp-2 leading-snug">
          {product.name}
        </h3>
        <div className="mt-auto flex flex-wrap items-baseline gap-2 pt-1">
          <span className="text-sm font-semibold text-dark">
            {formatPrice(hasDiscount ? (product.discountPrice ?? product.price) : product.price)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-gray-text line-through">
              {formatPrice(product.price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
