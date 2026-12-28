import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });

process.env.NODE_ENV = 'test';
process.env.BCRYPT_ROUNDS = '4';
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? 'test-secret-key-at-least-32-characters-long';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '';
process.env.CLIENT_URL = 'http://localhost:5173';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('Public Storefront API Integration Tests', async () => {
  const { createApp } = await import('../app.js');
  const { prisma, disconnectDb } = await import('../config/db.js');
  const { hashPassword } = await import('../utils/crypto.js');

  const app = createApp();
  const suffix = crypto.randomBytes(4).toString('hex');
  const reviewerEmail = `sf-reviewer-${suffix}@example.com`;
  const reviewer2Email = `sf-reviewer2-${suffix}@example.com`;
  const newsletterEmail = `sf-news-${suffix}@example.com`;

  let activeCatId = '';
  let inactiveCatId = '';
  const activeCatSlug = `sf-active-${suffix}`;
  const inactiveCatSlug = `sf-inactive-${suffix}`;

  let prodAId = '';
  const prodASlug = `sf-prod-a-${suffix}`;
  let prodBId = '';
  const prodBSlug = `sf-prod-b-${suffix}`;
  const prodDraftSlug = `sf-prod-draft-${suffix}`;
  const prodInactiveCatSlug = `sf-prod-inact-${suffix}`;
  const prodArchivedSlug = `sf-prod-arch-${suffix}`;

  const createdProductIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const hash = await hashPassword('Pass12345!');
    const [u1, u2] = await Promise.all([
      prisma.user.create({
        data: {
          email: reviewerEmail,
          fullName: 'Dilnoza Test',
          passwordHash: hash,
          role: 'CUSTOMER',
        },
      }),
      prisma.user.create({
        data: {
          email: reviewer2Email,
          fullName: 'Madina Test',
          passwordHash: hash,
          role: 'CUSTOMER',
        },
      }),
    ]);
    createdUserIds.push(u1.id, u2.id);

    const activeCat = await prisma.category.create({
      data: { name: `SF Active ${suffix}`, slug: activeCatSlug, sortOrder: 1, isActive: true },
    });
    const inactiveCat = await prisma.category.create({
      data: { name: `SF Inactive ${suffix}`, slug: inactiveCatSlug, sortOrder: 2, isActive: false },
    });
    activeCatId = activeCat.id;
    inactiveCatId = inactiveCat.id;
    createdCategoryIds.push(activeCatId, inactiveCatId);

    // Product A: regular 500_000, discount 200_000 (effective = 200_000)
    // Variants: (S, Qizil, stock=5), (M, Kok, stock=0), (L, Yashil, isArchived=true, stock=9)
    const prodA = await prisma.product.create({
      data: {
        categoryId: activeCatId,
        name: `SF Alpha Dress ${suffix}`,
        slug: prodASlug,
        description: 'Special storefront alpha test description',
        price: 500_000,
        discountPrice: 200_000,
        audience: 'WOMEN',
        status: 'PUBLISHED',
        sizeGuide: {
          unit: 'cm',
          rows: [{ size: 'S', chest: '86-89', waist: '66-69' }],
        },
        images: {
          create: [
            { url: 'https://res.cloudinary.com/demo/image/upload/a-main.jpg', isMain: true, sortOrder: 0, color: 'Qizil' },
            { url: 'https://res.cloudinary.com/demo/image/upload/a-blue.jpg', isMain: false, sortOrder: 1, color: 'Kok' },
          ],
        },
        variants: {
          create: [
            { size: 'S', color: 'Qizil', colorHex: '#DC2626', sku: `SF-A-S-R-${suffix}`, stock: 5 },
            { size: 'M', color: 'Kok', colorHex: '#2563EB', sku: `SF-A-M-B-${suffix}`, stock: 0 },
            { size: 'L', color: 'Yashil', colorHex: '#16A34A', sku: `SF-A-L-G-${suffix}`, stock: 9, isArchived: true },
          ],
        },
      },
      include: { variants: true },
    });
    prodAId = prodA.id;
    createdProductIds.push(prodAId);

    // Product B: regular 300_000, no discount (effective = 300_000)
    // Variants: (S, Kok, stock=4)
    const prodB = await prisma.product.create({
      data: {
        categoryId: activeCatId,
        name: `SF Beta Skirt ${suffix}`,
        slug: prodBSlug,
        description: 'Special storefront beta test description',
        price: 300_000,
        discountPrice: null,
        audience: 'TEEN_GIRLS',
        status: 'PUBLISHED',
        variants: {
          create: [
            { size: 'S', color: 'Kok', colorHex: '#2563EB', sku: `SF-B-S-B-${suffix}`, stock: 4 },
          ],
        },
      },
      include: { variants: true },
    });
    prodBId = prodB.id;
    createdProductIds.push(prodBId);

    // Draft product (must be hidden)
    const prodDraft = await prisma.product.create({
      data: {
        categoryId: activeCatId,
        name: `SF Draft ${suffix}`,
        slug: prodDraftSlug,
        description: 'Hidden draft product description',
        price: 150_000,
        audience: 'WOMEN',
        status: 'DRAFT',
      },
    });
    createdProductIds.push(prodDraft.id);

    // Archived product (must be hidden)
    const prodArch = await prisma.product.create({
      data: {
        categoryId: activeCatId,
        name: `SF Archived ${suffix}`,
        slug: prodArchivedSlug,
        description: 'Hidden archived product description',
        price: 150_000,
        audience: 'WOMEN',
        status: 'ARCHIVED',
      },
    });
    createdProductIds.push(prodArch.id);

    // Published product inside inactive category (must be hidden)
    const prodInact = await prisma.product.create({
      data: {
        categoryId: inactiveCatId,
        name: `SF HiddenCat ${suffix}`,
        slug: prodInactiveCatSlug,
        description: 'Hidden inactive category product description',
        price: 150_000,
        audience: 'WOMEN',
        status: 'PUBLISHED',
      },
    });
    createdProductIds.push(prodInact.id);

    // Reviews on Product A: 1 APPROVED, 1 PENDING
    await prisma.review.createMany({
      data: [
        {
          userId: u1.id,
          productId: prodAId,
          rating: 5,
          comment: 'Juda chiroyli!',
          status: 'APPROVED',
        },
        {
          userId: u2.id,
          productId: prodAId,
          rating: 1,
          comment: 'Hali tasdiqlanmagan',
          status: 'PENDING',
        },
      ],
    });

    // Orders for best sellers & trending tests
    const varA = prodA.variants.find((v) => v.size === 'S')!;
    const varB = prodB.variants[0]!;
    const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);

    // Delivered order 20 days ago: 50 units of prodA (bestSeller, NOT trending)
    const o1 = await prisma.order.create({
      data: {
        orderNumber: `T-SF1-${suffix}`,
        userId: u1.id,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal: 50 * 200_000,
        total: 50 * 200_000,
        recipientName: 'Test User',
        recipientPhone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Yunusobod',
        street: 'Test 1',
        createdAt: twentyDaysAgo,
        items: {
          create: [
            {
              variantId: varA.id,
              productId: prodAId,
              productName: prodA.name,
              size: varA.size,
              color: varA.color,
              sku: varA.sku,
              unitPrice: 200_000,
              regularPrice: 500_000,
              quantity: 50,
              lineTotal: 50 * 200_000,
            },
          ],
        },
      },
    });
    // Recent CONFIRMED order: 30 units of prodB (trending, NOT bestSeller yet)
    const o2 = await prisma.order.create({
      data: {
        orderNumber: `T-SF2-${suffix}`,
        userId: u1.id,
        status: 'CONFIRMED',
        paymentStatus: 'UNPAID',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal: 30 * 300_000,
        total: 30 * 300_000,
        recipientName: 'Test User',
        recipientPhone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Yunusobod',
        street: 'Test 2',
        items: {
          create: [
            {
              variantId: varB.id,
              productId: prodBId,
              productName: prodB.name,
              size: varB.size,
              color: varB.color,
              sku: varB.sku,
              unitPrice: 300_000,
              regularPrice: 300_000,
              quantity: 30,
              lineTotal: 30 * 300_000,
            },
          ],
        },
      },
    });
    // Recent CANCELLED order: 99 units of prodA (must NOT count for trending or bestSellers)
    const o3 = await prisma.order.create({
      data: {
        orderNumber: `T-SF3-${suffix}`,
        userId: u1.id,
        status: 'CANCELLED',
        paymentStatus: 'UNPAID',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal: 99 * 200_000,
        total: 99 * 200_000,
        recipientName: 'Test User',
        recipientPhone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Yunusobod',
        street: 'Test 3',
        items: {
          create: [
            {
              variantId: varA.id,
              productId: prodAId,
              productName: prodA.name,
              size: varA.size,
              color: varA.color,
              sku: varA.sku,
              unitPrice: 200_000,
              regularPrice: 500_000,
              quantity: 99,
              lineTotal: 99 * 200_000,
            },
          ],
        },
      },
    });
    createdOrderIds.push(o1.id, o2.id, o3.id);
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdProductIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.newsletterSubscriber.deleteMany({ where: { email: newsletterEmail } });
    await disconnectDb();
  });

  it('lists only active categories with published product counts', async () => {
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(200);
    const list = res.body.data as Array<{ slug: string; productsCount: number }>;
    const active = list.find((c) => c.slug === activeCatSlug);
    const inactive = list.find((c) => c.slug === inactiveCatSlug);
    expect(active).toBeDefined();
    expect(active?.productsCount).toBe(2); // prodA and prodB only (excludes draft & archived)
    expect(inactive).toBeUndefined();
  });

  it('filters by effective price (discount_price if set) and sorts by effective price', async () => {
    // prodA has regular=500k, discount=200k; prodB has regular=300k
    const rangeRes = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&maxPrice=250000`,
    );
    expect(rangeRes.status).toBe(200);
    expect(rangeRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodASlug]);

    const minRes = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&minPrice=250000`,
    );
    expect(minRes.status).toBe(200);
    expect(minRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodBSlug]);

    const ascRes = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&sort=price_asc`,
    );
    expect(ascRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([
      prodASlug,
      prodBSlug,
    ]);

    const descRes = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&sort=price_desc`,
    );
    expect(descRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([
      prodBSlug,
      prodASlug,
    ]);
  });

  it('matches size, color, and inStock on the SAME non-archived variant', async () => {
    // prodA has (S, Qizil, stock=5) and (M, Kok, stock=0) and archived (L, Yashil, stock=9)
    // prodB has (S, Kok, stock=4)
    const matchSame = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&size=S&color=Qizil&inStock=true`,
    );
    expect(matchSame.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodASlug]);

    // S + Kok matches prodB only (prodA has S/Qizil and M/Kok, NOT S/Kok!)
    const crossCombo = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&size=S&color=Kok`,
    );
    expect(crossCombo.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodBSlug]);

    // M + Kok matches prodA without inStock, excluded WITH inStock=true
    const outOfStockAllowed = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&size=M&color=Kok`,
    );
    expect(outOfStockAllowed.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([
      prodASlug,
    ]);

    const outOfStockBlocked = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&size=M&color=Kok&inStock=true`,
    );
    expect(outOfStockBlocked.body.data.items).toEqual([]);

    // Archived variant (L, Yashil) must NOT match
    const archivedVar = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&size=L&color=Yashil`,
    );
    expect(archivedVar.body.data.items).toEqual([]);
  });

  it('supports search, audience, discount filter, and hides non-published products', async () => {
    const searchRes = await request(app).get(`/api/v1/products?search=${encodeURIComponent(suffix)}`);
    const slugs = searchRes.body.data.items.map((p: { slug: string }) => p.slug);
    expect(slugs).toContain(prodASlug);
    expect(slugs).toContain(prodBSlug);
    expect(slugs).not.toContain(prodDraftSlug);
    expect(slugs).not.toContain(prodArchivedSlug);
    expect(slugs).not.toContain(prodInactiveCatSlug);

    const discRes = await request(app).get(`/api/v1/products?category=${activeCatSlug}&discount=true`);
    expect(discRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodASlug]);

    const audRes = await request(app).get(
      `/api/v1/products?category=${activeCatSlug}&audience=TEEN_GIRLS`,
    );
    expect(audRes.body.data.items.map((p: { slug: string }) => p.slug)).toEqual([prodBSlug]);
  });

  it('computes home sections correctly (bestSellers = delivered, trending = 14d non-cancelled)', async () => {
    const res = await request(app).get('/api/v1/products/home');
    expect(res.status).toBe(200);
    const home = res.body.data as {
      newArrivals: Array<{ slug: string }>;
      bestSellers: Array<{ slug: string }>;
      trending: Array<{ slug: string }>;
      discounts: Array<{ slug: string }>;
    };

    expect(home.bestSellers[0]?.slug).toBe(prodASlug);
    expect(home.trending[0]?.slug).toBe(prodBSlug);
    expect(home.trending.map((p) => p.slug)).not.toContain(prodASlug); // 20 days ago + cancelled recent
    expect(home.discounts.map((p) => p.slug)).toContain(prodASlug);
  });

  it('returns product detail with non-archived variants, review summary, and hides drafts/inactive', async () => {
    const res = await request(app).get(`/api/v1/products/${prodASlug}`);
    expect(res.status).toBe(200);
    expect(res.body.data.variants).toHaveLength(2); // excludes archived L/Yashil
    expect(res.body.data.reviewSummary).toEqual({ averageRating: 5, count: 1 });
    expect(res.body.data.sizeGuide.unit).toBe('cm');

    const draftRes = await request(app).get(`/api/v1/products/${prodDraftSlug}`);
    expect(draftRes.status).toBe(404);

    const inactiveCatRes = await request(app).get(`/api/v1/products/${prodInactiveCatSlug}`);
    expect(inactiveCatRes.status).toBe(404);
  });

  it('returns only approved reviews without exposing user email', async () => {
    const res = await request(app).get(`/api/v1/products/${prodAId}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].authorName).toBe('Dilnoza Test');
    expect(res.body.data.items[0].email).toBeUndefined();
    expect(res.body.data.summary).toEqual({ averageRating: 5, count: 1 });
  });

  it('returns public store settings without private bank transfer details', async () => {
    const res = await request(app).get('/api/v1/settings');
    expect(res.status).toBe(200);
    expect(res.body.data.storeName).toBeTruthy();
    expect(res.body.data.bankTransferDetails).toBeUndefined();
  });

  it('handles newsletter subscription idempotently and validates email', async () => {
    const bad = await request(app).post('/api/v1/newsletter').send({ email: 'not-an-email' });
    expect(bad.status).toBe(400);

    const first = await request(app).post('/api/v1/newsletter').send({ email: newsletterEmail });
    expect(first.status).toBe(201);
    expect(first.body.data.alreadySubscribed).toBe(false);

    const second = await request(app).post('/api/v1/newsletter').send({ email: newsletterEmail });
    expect(second.status).toBe(200);
    expect(second.body.data.alreadySubscribed).toBe(true);
  });
});
