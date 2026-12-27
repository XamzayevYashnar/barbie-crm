import { describe, expect, it } from 'vitest';
import { formatOrderNumber, formatPrice, slugify } from './format.js';
import { phoneSchema, registerSchema } from './index.js';

describe('shared format helpers', () => {
  it('formats UZS prices as integers with space separators', () => {
    expect(formatPrice(250000)).toBe("250 000 so'm");
    expect(formatPrice(0)).toBe("0 so'm");
    expect(formatPrice(1234567.8)).toBe("1 234 568 so'm");
  });

  it('formats human-readable order numbers with BS- prefix', () => {
    expect(formatOrderNumber(1)).toBe('BS-000001');
    expect(formatOrderNumber(123)).toBe('BS-000123');
    expect(formatOrderNumber(999999)).toBe('BS-999999');
  });

  it('slugifies Uzbek Latin names cleanly', () => {
    expect(slugify("Atlas midi ko'ylak")).toBe('atlas-midi-koylak');
    expect(slugify("  Plisse — Yubka! ")).toBe('plisse-yubka');
  });
});

describe('shared validation schemas', () => {
  it('validates Uzbekistan phone format +998XXXXXXXXX', () => {
    expect(phoneSchema.safeParse('+998901234567').success).toBe(true);
    expect(phoneSchema.safeParse('998901234567').success).toBe(false);
    expect(phoneSchema.safeParse('+9989012345').success).toBe(false);
  });

  it('enforces minimum 8-char password on register', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Malika',
        email: 'malika@example.com',
        password: 'short',
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        fullName: 'Malika',
        email: 'MALIKA@EXAMPLE.COM',
        phone: '',
        password: 'Password123!',
      }),
    ).toMatchObject({
      success: true,
      data: { email: 'malika@example.com', phone: undefined },
    });
  });
});
