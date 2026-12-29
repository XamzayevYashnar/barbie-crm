import { MAX_CART_ITEM_QUANTITY } from '@bella/shared';

export interface GuestCartItem {
  variantId: string;
  quantity: number;
}

const STORAGE_KEY = 'bs_guest_cart_v1';
const COUPON_KEY = 'bs_checkout_coupon_v1';

export function normalizeGuestCartItems(raw: unknown): GuestCartItem[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const variantId = typeof obj.variantId === 'string' ? obj.variantId.trim() : '';
    const quantity = typeof obj.quantity === 'number' ? Math.floor(obj.quantity) : NaN;
    if (!variantId || !Number.isFinite(quantity) || quantity <= 0) continue;
    const clamped = Math.min(MAX_CART_ITEM_QUANTITY, quantity);
    const prev = map.get(variantId) ?? 0;
    if (clamped > prev) map.set(variantId, clamped);
  }
  return Array.from(map.entries()).map(([variantId, quantity]) => ({ variantId, quantity }));
}

export function loadGuestCart(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return normalizeGuestCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveGuestCart(items: GuestCartItem[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeGuestCartItems(items)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGuestCart(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function addGuestCartItem(
  items: GuestCartItem[],
  variantId: string,
  quantity: number,
  maxStock?: number,
): GuestCartItem[] {
  const safeQty = Math.max(1, Math.floor(quantity));
  const limit =
    typeof maxStock === 'number' && maxStock > 0
      ? Math.min(MAX_CART_ITEM_QUANTITY, maxStock)
      : MAX_CART_ITEM_QUANTITY;
  const existing = items.find((i) => i.variantId === variantId);
  if (existing) {
    const nextQty = Math.min(limit, existing.quantity + safeQty);
    return items.map((i) => (i.variantId === variantId ? { ...i, quantity: nextQty } : i));
  }
  return [...items, { variantId, quantity: Math.min(limit, safeQty) }];
}

export function updateGuestCartItem(
  items: GuestCartItem[],
  variantId: string,
  quantity: number,
  maxStock?: number,
): GuestCartItem[] {
  const safeQty = Math.floor(quantity);
  if (safeQty <= 0) {
    return items.filter((i) => i.variantId !== variantId);
  }
  const limit =
    typeof maxStock === 'number' && maxStock > 0
      ? Math.min(MAX_CART_ITEM_QUANTITY, maxStock)
      : MAX_CART_ITEM_QUANTITY;
  return items.map((i) =>
    i.variantId === variantId ? { ...i, quantity: Math.min(limit, safeQty) } : i,
  );
}

export function removeGuestCartItem(items: GuestCartItem[], variantId: string): GuestCartItem[] {
  return items.filter((i) => i.variantId !== variantId);
}

export function loadSavedCoupon(): string {
  try {
    return sessionStorage.getItem(COUPON_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCoupon(code: string): void {
  try {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      sessionStorage.removeItem(COUPON_KEY);
    } else {
      sessionStorage.setItem(COUPON_KEY, clean);
    }
  } catch {
    // ignore
  }
}
