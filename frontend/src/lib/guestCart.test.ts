import { describe, expect, it } from 'vitest';
import {
  addGuestCartItem,
  normalizeGuestCartItems,
  removeGuestCartItem,
  updateGuestCartItem,
} from './guestCart';

describe('guestCart helpers', () => {
  it('normalizes and deduplicates invalid/repeated entries using max quantity', () => {
    const result = normalizeGuestCartItems([
      { variantId: 'v1', quantity: 2 },
      { variantId: 'v1', quantity: 4 },
      { variantId: 'v2', quantity: 0 },
      { variantId: '', quantity: 5 },
      null,
      { variantId: 'v3', quantity: 999 },
    ]);

    expect(result).toEqual([
      { variantId: 'v1', quantity: 4 },
      { variantId: 'v3', quantity: 50 },
    ]);
  });

  it('adds items and clamps to maxStock', () => {
    const after1 = addGuestCartItem([], 'v1', 2, 3);
    expect(after1).toEqual([{ variantId: 'v1', quantity: 2 }]);

    const after2 = addGuestCartItem(after1, 'v1', 5, 3);
    expect(after2).toEqual([{ variantId: 'v1', quantity: 3 }]);
  });

  it('updates and removes items cleanly', () => {
    const initial = [
      { variantId: 'v1', quantity: 2 },
      { variantId: 'v2', quantity: 1 },
    ];
    expect(updateGuestCartItem(initial, 'v1', 5, 4)).toEqual([
      { variantId: 'v1', quantity: 4 },
      { variantId: 'v2', quantity: 1 },
    ]);
    expect(updateGuestCartItem(initial, 'v1', 0)).toEqual([{ variantId: 'v2', quantity: 1 }]);
    expect(removeGuestCartItem(initial, 'v2')).toEqual([{ variantId: 'v1', quantity: 2 }]);
  });
});
