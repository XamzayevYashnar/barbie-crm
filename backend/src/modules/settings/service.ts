import {
  STORE_NAME,
  type HeroBannerDto,
  type PublicStoreSettingsDto,
} from '@bella/shared';
import { prisma } from '../../config/db.js';

function parseSocialLinks(raw: unknown): PublicStoreSettingsDto['socialLinks'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const links: NonNullable<PublicStoreSettingsDto['socialLinks']> = {};
  if (typeof obj.instagram === 'string' && obj.instagram.trim()) links.instagram = obj.instagram.trim();
  if (typeof obj.telegram === 'string' && obj.telegram.trim()) links.telegram = obj.telegram.trim();
  if (typeof obj.facebook === 'string' && obj.facebook.trim()) links.facebook = obj.facebook.trim();
  return Object.keys(links).length > 0 ? links : null;
}

function parseHeroBanner(raw: unknown): HeroBannerDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim() : '';
  const ctaLabel = typeof obj.ctaLabel === 'string' ? obj.ctaLabel.trim() : '';
  const ctaHref = typeof obj.ctaHref === 'string' ? obj.ctaHref.trim() : '/shop';
  const imageUrl = typeof obj.imageUrl === 'string' && obj.imageUrl.trim() ? obj.imageUrl.trim() : null;
  if (!title) return null;
  return {
    title,
    subtitle,
    ctaLabel: ctaLabel || 'Katalogni ko‘rish',
    ctaHref: ctaHref.startsWith('/') ? ctaHref : '/shop',
    imageUrl,
  };
}

export async function getPublicSettings(): Promise<PublicStoreSettingsDto> {
  const settings = await prisma.storeSettings.findUnique({
    where: { id: 'default' },
    select: {
      storeName: true,
      logoUrl: true,
      phone: true,
      email: true,
      address: true,
      workingHours: true,
      socialLinks: true,
      deliveryFee: true,
      freeDeliveryThreshold: true,
      lowStockThreshold: true,
      heroBanner: true,
    },
  });

  if (!settings) {
    return {
      storeName: STORE_NAME,
      logoUrl: null,
      phone: null,
      email: null,
      address: null,
      workingHours: null,
      socialLinks: null,
      deliveryFee: 30000,
      freeDeliveryThreshold: 500000,
      lowStockThreshold: 3,
      heroBanner: null,
    };
  }

  return {
    storeName: settings.storeName,
    logoUrl: settings.logoUrl,
    phone: settings.phone,
    email: settings.email,
    address: settings.address,
    workingHours: settings.workingHours,
    socialLinks: parseSocialLinks(settings.socialLinks),
    deliveryFee: settings.deliveryFee,
    freeDeliveryThreshold: settings.freeDeliveryThreshold,
    lowStockThreshold: settings.lowStockThreshold,
    heroBanner: parseHeroBanner(settings.heroBanner),
  };
}
