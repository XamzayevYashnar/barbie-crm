import { Heart, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, buttonVariants, ProductCard, Skeleton, useToast } from '../components/ui';
import { t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';
import { useWishlist } from '../wishlist/useWishlist';

export function WishlistPage() {
  const { items, isLoading, removeWishlist } = useWishlist();
  const toast = useToast();

  const handleRemove = async (productId: string) => {
    try {
      await removeWishlist(productId);
      toast.success(t.product.removedFromWishlist);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t.common.unexpectedError));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-dark">{t.wishlist.title}</h1>
        <p className="mt-1 text-sm text-gray-text">{t.wishlist.subtitle}</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full rounded-[16px]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-[16px] border border-light-pink bg-surface px-6 py-16 text-center shadow-soft">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-light-pink text-dark">
            <Heart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-dark">{t.wishlist.emptyTitle}</h2>
          <p className="mt-2 max-w-sm text-sm text-gray-text">{t.wishlist.emptyDesc}</p>
          <Link to="/shop" className={buttonVariants({ variant: 'primary', className: 'mt-6' })}>
            {t.wishlist.goToShop}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-2">
              <ProductCard product={item.product} className="flex-1" />
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRemove(item.productId)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.wishlist.remove}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
