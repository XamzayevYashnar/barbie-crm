import { Sparkles, Truck, ShoppingBag, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Badge, buttonVariants } from '../components/ui';
import { t } from '../i18n';

export function HomePage() {
  const { user, isAdmin } = useAuth();

  return (
    <div className="flex flex-col">
      {/* Hero section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-light-pink/60 via-cream to-cream">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="pink" className="mb-4">
              {t.home.heroEyebrow}
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight text-dark sm:text-5xl lg:text-6xl leading-tight">
              {t.home.heroTitle}
            </h1>
            <p className="mt-5 text-base text-gray-text sm:text-lg leading-relaxed">
              {t.home.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              {user ? (
                <>
                  <Link
                    to="/profile"
                    className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    {t.home.ctaProfile}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className={buttonVariants({ variant: 'outline', size: 'lg', fullWidth: true })}
                    >
                      {t.home.ctaAdmin}
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    {t.home.ctaPrimary}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className={buttonVariants({ variant: 'outline', size: 'lg', fullWidth: true })}
                  >
                    {t.home.ctaSecondary}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-semibold text-dark sm:text-3xl">
          {t.home.featuresTitle}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          <div className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink/70">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-base font-semibold text-dark">{t.home.feature1Title}</h3>
            <p className="mt-1.5 text-sm text-gray-text leading-relaxed">{t.home.feature1Desc}</p>
          </div>
          <div className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink/70">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-base font-semibold text-dark">{t.home.feature2Title}</h3>
            <p className="mt-1.5 text-sm text-gray-text leading-relaxed">{t.home.feature2Desc}</p>
          </div>
          <div className="rounded-[16px] bg-surface p-6 shadow-soft border border-light-pink/70">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[12px] bg-light-pink text-dark">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-sans text-base font-semibold text-dark">{t.home.feature3Title}</h3>
            <p className="mt-1.5 text-sm text-gray-text leading-relaxed">{t.home.feature3Desc}</p>
          </div>
        </div>

        <p className="mx-auto mt-10 max-w-xl rounded-[14px] border border-light-pink bg-surface/80 px-4 py-3 text-center text-xs text-gray-text">
          {t.home.phaseNote}
        </p>
      </section>
    </div>
  );
}
