import { useState, type FormEvent } from 'react';
import { type ProductCardDto } from '@bella/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  buttonVariants,
  ProductCard,
  ProductCardSkeleton,
  Skeleton,
  useToast,
} from '../components/ui';
import { formatMessage, t } from '../i18n';
import { getApiErrorMessage } from '../lib/api';
import { getOptimizedImageUrl } from '../lib/image';
import {
  fetchHomeProducts,
  fetchPublicCategories,
  fetchPublicSettings,
  subscribeToNewsletter,
} from '../lib/storefrontApi';

interface ProductSectionProps {
  title: string;
  viewAllHref: string;
  products: ProductCardDto[];
  isLoading: boolean;
}

function ProductSection({ title, viewAllHref, products, isLoading }: ProductSectionProps) {
  if (!isLoading && products.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold text-dark sm:text-3xl">{title}</h2>
        <Link
          to={viewAllHref}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-dark hover:underline underline-offset-4 decoration-soft-pink decoration-2"
        >
          {t.home.viewAll}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  );
}

export function HomePage() {
  const toast = useToast();
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });

  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
    staleTime: 2 * 60 * 1000,
  });

  const { data: homeProducts, isLoading: homeLoading } = useQuery({
    queryKey: ['home-products'],
    queryFn: fetchHomeProducts,
    staleTime: 60 * 1000,
  });

  const newsletterMutation = useMutation({
    mutationFn: subscribeToNewsletter,
    onSuccess: (res) => {
      toast.success(res.alreadySubscribed ? t.home.newsletterAlready : t.home.newsletterSuccess);
      setNewsletterEmail('');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t.home.newsletterError));
    },
  });

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed) return;
    newsletterMutation.mutate(trimmed);
  };

  const hero = settings?.heroBanner;
  const heroTitle = hero?.title ?? t.home.heroTitle;
  const heroSubtitle = hero?.subtitle ?? t.home.heroSubtitle;
  const heroCtaLabel = hero?.ctaLabel ?? t.home.viewAll;
  const heroCtaHref = hero?.ctaHref ?? '/shop';

  return (
    <div className="flex flex-col pb-12">
      {/* Hero Banner (admin-editable via store_settings.heroBanner) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-light-pink/70 via-light-pink/30 to-cream">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          {hero?.imageUrl ? (
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
              <div className="text-center lg:text-left">
                <Badge variant="pink" className="mb-4">
                  {t.home.heroEyebrow}
                </Badge>
                <h1 className="text-3xl font-semibold tracking-tight text-dark sm:text-5xl leading-tight">
                  {heroTitle}
                </h1>
                <p className="mt-4 text-base text-gray-text sm:text-lg leading-relaxed max-w-xl mx-auto lg:mx-0">
                  {heroSubtitle}
                </p>
                <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start">
                  <Link to={heroCtaHref} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                    {heroCtaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/shop?discount=true"
                    className={buttonVariants({ variant: 'outline', size: 'lg' })}
                  >
                    {t.home.discountsTitle}
                  </Link>
                </div>
              </div>
              <div className="overflow-hidden rounded-[20px] shadow-elevated bg-surface aspect-[4/3] lg:aspect-[5/4]">
                <img
                  src={getOptimizedImageUrl(hero.imageUrl, 1200)}
                  alt={heroTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="pink" className="mb-4">
                {t.home.heroEyebrow}
              </Badge>
              <h1 className="text-3xl font-semibold tracking-tight text-dark sm:text-5xl lg:text-6xl leading-tight">
                {heroTitle}
              </h1>
              <p className="mt-4 text-base text-gray-text sm:text-lg leading-relaxed">
                {heroSubtitle}
              </p>
              <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <Link to={heroCtaHref} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                  {heroCtaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/shop?discount=true"
                  className={buttonVariants({ variant: 'outline', size: 'lg' })}
                >
                  {t.home.discountsTitle}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-dark sm:text-3xl">
              {t.home.categoriesTitle}
            </h2>
            <p className="mt-1 text-sm text-gray-text">{t.home.categoriesSubtitle}</p>
          </div>
          <Link
            to="/shop"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-dark hover:underline underline-offset-4 decoration-soft-pink decoration-2"
          >
            {t.home.viewAll}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {categoriesLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-[16px]" />
              ))
            : (categories ?? []).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group flex flex-col overflow-hidden rounded-[16px] border border-light-pink/80 bg-surface shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {cat.imageUrl ? (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-light-pink/40">
                      <img
                        src={getOptimizedImageUrl(cat.imageUrl, 500)}
                        alt={cat.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </div>
                  ) : (
                    <div className="flex h-16 items-center justify-center bg-gradient-to-br from-light-pink/70 to-cream px-3 text-center">
                      <span className="font-heading text-lg font-medium text-dark">
                        {cat.name.charAt(0)}
                      </span>
                    </div>
                  )}
                  <div className="p-3 sm:p-3.5 min-w-0">
                    <h3 className="font-sans text-sm font-semibold text-dark truncate">
                      {cat.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-gray-text">
                      {formatMessage(t.home.categoryCount, { count: cat.productsCount })}
                    </p>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* New Arrivals */}
      <ProductSection
        title={t.home.newArrivalsTitle}
        viewAllHref="/shop?sort=newest"
        products={homeProducts?.newArrivals ?? []}
        isLoading={homeLoading}
      />

      {/* Best Sellers (delivered all time) */}
      <ProductSection
        title={t.home.bestSellersTitle}
        viewAllHref="/shop?sort=popular"
        products={homeProducts?.bestSellers ?? []}
        isLoading={homeLoading}
      />

      {/* Trending (last 14 days, non-cancelled) */}
      <ProductSection
        title={t.home.trendingTitle}
        viewAllHref="/shop?sort=popular"
        products={homeProducts?.trending ?? []}
        isLoading={homeLoading}
      />

      {/* Discounts */}
      <ProductSection
        title={t.home.discountsTitle}
        viewAllHref="/shop?discount=true"
        products={homeProducts?.discounts ?? []}
        isLoading={homeLoading}
      />

      {/* Value props */}
      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          <div className="rounded-[16px] bg-surface p-5 shadow-soft border border-light-pink/70">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-sm font-semibold text-dark">{t.home.feature1Title}</h3>
            <p className="mt-1 text-xs text-gray-text leading-relaxed">{t.home.feature1Desc}</p>
          </div>
          <div className="rounded-[16px] bg-surface p-5 shadow-soft border border-light-pink/70">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-sm font-semibold text-dark">{t.home.feature2Title}</h3>
            <p className="mt-1 text-xs text-gray-text leading-relaxed">{t.home.feature2Desc}</p>
          </div>
          <div className="rounded-[16px] bg-surface p-5 shadow-soft border border-light-pink/70">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-sm font-semibold text-dark">{t.home.feature3Title}</h3>
            <p className="mt-1 text-xs text-gray-text leading-relaxed">{t.home.feature3Desc}</p>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="rounded-[20px] bg-light-pink/60 border border-light-pink px-5 py-10 text-center sm:px-10">
          <h2 className="text-2xl font-semibold text-dark sm:text-3xl">
            {t.home.newsletterTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-gray-text">
            {t.home.newsletterSubtitle}
          </p>
          <form
            onSubmit={handleNewsletterSubmit}
            className="mx-auto mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder={t.home.newsletterPlaceholder}
              aria-label={t.home.newsletterPlaceholder}
              className="h-11 flex-1 rounded-[12px] border border-gray-border/50 bg-surface px-4 text-sm text-dark placeholder:text-gray-text focus:border-dark focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={newsletterMutation.isPending}
              className="h-11 shrink-0"
            >
              {t.home.newsletterButton}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
