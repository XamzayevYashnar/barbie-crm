import { useQuery } from '@tanstack/react-query';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMessage, t } from '../../i18n';
import { fetchPublicSettings } from '../../lib/storefrontApi';

export function Footer() {
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
  });

  const storeName = settings?.storeName ?? t.brand.name;

  return (
    <footer className="mt-auto border-t border-light-pink bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <Link to="/" className="font-heading text-xl font-semibold text-dark">
              {storeName}
            </Link>
            <p className="mt-2.5 text-sm text-gray-text leading-relaxed">{t.brand.tagline}</p>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-dark">{t.footer.shopSection}</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-text">
              <li>
                <Link to="/shop" className="hover:text-dark transition-colors">
                  {t.footer.allProducts}
                </Link>
              </li>
              <li>
                <Link to="/shop?discount=true" className="hover:text-dark transition-colors">
                  {t.footer.discounts}
                </Link>
              </li>
              <li>
                <Link to="/shop?audience=WOMEN" className="hover:text-dark transition-colors">
                  {t.footer.women}
                </Link>
              </li>
              <li>
                <Link to="/shop?audience=TEEN_GIRLS" className="hover:text-dark transition-colors">
                  {t.footer.teenGirls}
                </Link>
              </li>
              <li>
                <Link to="/shop?audience=GIRLS" className="hover:text-dark transition-colors">
                  {t.footer.girls}
                </Link>
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <h3 className="font-sans text-sm font-semibold text-dark">{t.footer.contactSection}</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-text">
              {settings?.phone && (
                <li className="flex items-start gap-2">
                  <Phone className="h-4 w-4 shrink-0 mt-0.5 text-gray-border" aria-hidden="true" />
                  <a href={`tel:${settings.phone}`} className="hover:text-dark transition-colors">
                    {settings.phone}
                  </a>
                </li>
              )}
              {settings?.email && (
                <li className="flex items-start gap-2 min-w-0">
                  <Mail className="h-4 w-4 shrink-0 mt-0.5 text-gray-border" aria-hidden="true" />
                  <a
                    href={`mailto:${settings.email}`}
                    className="hover:text-dark transition-colors truncate"
                  >
                    {settings.email}
                  </a>
                </li>
              )}
              {settings?.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-gray-border" aria-hidden="true" />
                  <span>{settings.address}</span>
                </li>
              )}
              {settings?.workingHours && (
                <li className="flex items-start gap-2">
                  <Clock className="h-4 w-4 shrink-0 mt-0.5 text-gray-border" aria-hidden="true" />
                  <span>{settings.workingHours}</span>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-sm font-semibold text-dark">{t.footer.socialSection}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {settings?.socialLinks?.instagram && (
                <a
                  href={settings.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center rounded-full border border-light-pink bg-cream/60 px-3.5 text-xs font-medium text-dark hover:bg-light-pink transition-colors"
                >
                  Instagram
                </a>
              )}
              {settings?.socialLinks?.telegram && (
                <a
                  href={settings.socialLinks.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center rounded-full border border-light-pink bg-cream/60 px-3.5 text-xs font-medium text-dark hover:bg-light-pink transition-colors"
                >
                  Telegram
                </a>
              )}
              {settings?.socialLinks?.facebook && (
                <a
                  href={settings.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center rounded-full border border-light-pink bg-cream/60 px-3.5 text-xs font-medium text-dark hover:bg-light-pink transition-colors"
                >
                  Facebook
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-light-pink pt-6 text-center text-xs text-gray-text sm:flex-row sm:text-left">
          <p>{formatMessage(t.footer.rights, { year: new Date().getFullYear() })}</p>
          <p>{t.footer.note}</p>
        </div>
      </div>
    </footer>
  );
}
