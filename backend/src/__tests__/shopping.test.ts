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
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'demo-cloud';
process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '1234567890';
process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || 'demo-secret-key';
process.env.CLOUDINARY_FOLDER = process.env.CLOUDINARY_FOLDER || 'bella-style';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('Phase 4 Shopping Integration Tests', async () => {
  const { createApp } = await import('../app.js');
  const { prisma, disconnectDb } = await import('../config/db.js');
  const { hashPassword } = await import('../utils/crypto.js');
  const { env } = await import('../config/env.js');

  const app = createApp();
  const suffix = crypto.randomBytes(4).toString('hex');

  const cust1Email = `shop-c1-${suffix}@example.com`;
  const cust2Email = `shop-c2-${suffix}@example.com`;
  const adminEmail = `shop-admin-${suffix}@example.com`;
  const couponCode = `SHOP10_${suffix}`.toUpperCase();
  const limitedCouponCode = `ONEUSE_${suffix}`.toUpperCase();

  let cust1Token = '';
  let cust2Token = '';
  let adminToken = '';
  let cust1Id = '';
  let cust2Id = '';
  let cust1AddressId = '';

  let categoryId = '';
  let productId = '';
  let varMainId = ''; // stock 10, regular 200k, discount 150k
  let varLastId = ''; // stock 1
  let varMergeId = ''; // stock 2 (tests capping + idempotent merge)
  let couponId = '';
  let limitedCouponId = '';

  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    const hash = await hashPassword('Pass12345!');
    const [c1, c2] = await Promise.all([
      prisma.user.create({
        data: { email: cust1Email, fullName: 'Customer One', passwordHash: hash, role: 'CUSTOMER' },
      }),
      prisma.user.create({
        data: { email: cust2Email, fullName: 'Customer Two', passwordHash: hash, role: 'CUSTOMER' },
      }),
      prisma.user.create({
        data: { email: adminEmail, fullName: 'Shop Admin', passwordHash: hash, role: 'ADMIN' },
      }),
    ]);
    cust1Id = c1.id;
    cust2Id = c2.id;

    const [l1, l2, la] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: cust1Email, password: 'Pass12345!' }),
      request(app).post('/api/v1/auth/login').send({ email: cust2Email, password: 'Pass12345!' }),
      request(app).post('/api/v1/auth/login').send({ email: adminEmail, password: 'Pass12345!' }),
    ]);
    cust1Token = l1.body.data.accessToken as string;
    cust2Token = l2.body.data.accessToken as string;
    adminToken = la.body.data.accessToken as string;

    const addr = await prisma.address.create({
      data: {
        userId: cust1Id,
        label: 'Uy',
        recipientName: 'Customer One',
        phone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Chilonzor',
        street: '1-kvartal, 5-uy',
        isDefault: true,
      },
    });
    cust1AddressId = addr.id;

    const cat = await prisma.category.create({
      data: { name: `Shop Cat ${suffix}`, slug: `shop-cat-${suffix}`, sortOrder: 1, isActive: true },
    });
    categoryId = cat.id;

    const prod = await prisma.product.create({
      data: {
        categoryId,
        name: `Shop Dress ${suffix}`,
        slug: `shop-dress-${suffix}`,
        description: 'Shopping integration test dress description',
        price: 200_000,
        discountPrice: 150_000,
        audience: 'WOMEN',
        status: 'PUBLISHED',
        variants: {
          create: [
            { size: 'S', color: 'Oq', colorHex: '#FFFFFF', sku: `SH-MAIN-${suffix}`, stock: 10 },
            { size: 'M', color: 'Qora', colorHex: '#292329', sku: `SH-LAST-${suffix}`, stock: 1 },
            { size: 'L', color: 'Pushti', colorHex: '#F8C8DC', sku: `SH-MRG-${suffix}`, stock: 2 },
          ],
        },
      },
      include: { variants: true },
    });
    productId = prod.id;
    varMainId = prod.variants.find((v) => v.size === 'S')!.id;
    varLastId = prod.variants.find((v) => v.size === 'M')!.id;
    varMergeId = prod.variants.find((v) => v.size === 'L')!.id;

    const now = new Date();
    const later = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const c = await prisma.coupon.create({
      data: {
        code: couponCode,
        discountPercent: 10,
        minOrderAmount: 100_000,
        maxUsageTotal: 50,
        maxUsagePerUser: 1,
        startsAt: new Date(now.getTime() - 60_000),
        expiresAt: later,
        isActive: true,
      },
    });
    couponId = c.id;

    const lc = await prisma.coupon.create({
      data: {
        code: limitedCouponCode,
        discountPercent: 20,
        minOrderAmount: 100_000,
        maxUsageTotal: 1,
        maxUsagePerUser: 1,
        startsAt: new Date(now.getTime() - 60_000),
        expiresAt: later,
        isActive: true,
      },
    });
    limitedCouponId = lc.id;
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.stockMovement.deleteMany({ where: { orderId: { in: createdOrderIds } } });
      await prisma.couponUsage.deleteMany({ where: { orderId: { in: createdOrderIds } } });
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    await prisma.review.deleteMany({ where: { productId } });
    await prisma.wishlistItem.deleteMany({ where: { productId } });
    await prisma.cart.deleteMany({ where: { userId: { in: [cust1Id, cust2Id] } } });
    await prisma.address.deleteMany({ where: { userId: { in: [cust1Id, cust2Id] } } });
    await prisma.coupon.deleteMany({ where: { id: { in: [couponId, limitedCouponId] } } });
    await prisma.product.deleteMany({ where: { id: productId } });
    await prisma.category.deleteMany({ where: { id: categoryId } });
    await prisma.user.deleteMany({ where: { email: { in: [cust1Email, cust2Email, adminEmail] } } });
    await disconnectDb();
  });

  const baseShipping = {
    paymentMethod: 'CASH_ON_DELIVERY' as const,
    recipientName: 'Test Buyer',
    recipientPhone: '+998901234567',
    region: 'Toshkent shahri',
    city: 'Yunusobod',
    street: 'Amir Temur 10',
  };

  it('calculates all prices and totals on the backend (ignoring client price tampering)', async () => {
    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        items: [{ variantId: varMainId, quantity: 2 }],
        couponCode,
        price: 1, // ignored
        total: 1, // ignored
      });
    expect(quote.status).toBe(200);
    // 2 * 150_000 (discount price) = 300_000 subtotal; 10% coupon = 30_000; after discount = 270_000
    expect(quote.body.data.subtotal).toBe(300_000);
    expect(quote.body.data.discountAmount).toBe(30_000);
    expect(quote.body.data.total).toBe(270_000 + quote.body.data.deliveryFee);

    const idemKey = `price-check-${suffix}-01`;
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .set('Idempotency-Key', idemKey)
      .send({
        ...baseShipping,
        items: [{ variantId: varMainId, quantity: 2 }],
        couponCode,
        // Tampered fields must be ignored by Zod/service
        subtotal: 1,
        discountAmount: 299_999,
        deliveryFee: 0,
        total: 1,
        expectedTotal: quote.body.data.total,
      });

    expect(orderRes.status).toBe(201);
    createdOrderIds.push(orderRes.body.data.id);
    expect(orderRes.body.data.subtotal).toBe(300_000);
    expect(orderRes.body.data.discountAmount).toBe(30_000);
    expect(orderRes.body.data.total).toBe(quote.body.data.total);
    expect(orderRes.body.data.items[0].unitPrice).toBe(150_000);
    expect(orderRes.body.data.items[0].regularPrice).toBe(200_000);
  });

  it('rejects order when expectedTotal differs from live total (without touching stock)', async () => {
    const before = await prisma.productVariant.findUniqueOrThrow({ where: { id: varMainId } });
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .set('Idempotency-Key', `drift-check-${suffix}-01`)
      .send({
        ...baseShipping,
        items: [{ variantId: varMainId, quantity: 1 }],
        expectedTotal: 123_456, // stale total
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TOTAL_CHANGED');
    const currentTotalDetail = res.body.error.details.find(
      (d: { field: string }) => d.field === 'currentTotal',
    );
    expect(Number(currentTotalDetail.message)).toBeGreaterThan(150_000 - 1);

    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: varMainId } });
    expect(after.stock).toBe(before.stock);
  });

  it('prevents two simultaneous orders from both buying the last item', async () => {
    const payload1 = { ...baseShipping, items: [{ variantId: varLastId, quantity: 1 }] };
    const payload2 = { ...baseShipping, items: [{ variantId: varLastId, quantity: 1 }] };

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${cust1Token}`)
        .set('Idempotency-Key', `race-last-c1-${suffix}`)
        .send(payload1),
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${cust2Token}`)
        .set('Idempotency-Key', `race-last-c2-${suffix}`)
        .send(payload2),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winner = r1.status === 201 ? r1 : r2;
    const loser = r1.status === 201 ? r2 : r1;
    createdOrderIds.push(winner.body.data.id);
    expect(loser.body.error.code).toBe('OUT_OF_STOCK');

    const variantAfter = await prisma.productVariant.findUniqueOrThrow({ where: { id: varLastId } });
    expect(variantAfter.stock).toBe(0);
  });

  it('handles double-click checkout idempotency and rejects key reuse with different body', async () => {
    const sameKey = `double-click-${suffix}`;
    const body = { ...baseShipping, items: [{ variantId: varMainId, quantity: 1 }] };

    // Simultaneous double submit with identical key & body
    const [a, b] = await Promise.all([
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${cust2Token}`)
        .set('Idempotency-Key', sameKey)
        .send(body),
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${cust2Token}`)
        .set('Idempotency-Key', sameKey)
        .send(body),
    ]);

    expect([a.status, b.status].every((s) => s === 200 || s === 201)).toBe(true);
    expect(a.body.data.id).toBe(b.body.data.id);
    createdOrderIds.push(a.body.data.id);

    // Same key with DIFFERENT body must return 409 error (not old order)
    const diffBody = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust2Token}`)
      .set('Idempotency-Key', sameKey)
      .send({ ...baseShipping, items: [{ variantId: varMainId, quantity: 2 }] });
    expect(diffBody.status).toBe(409);
    expect(diffBody.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');

    // SAME key used by a DIFFERENT user MUST succeed (scoped per user!)
    const otherUser = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .set('Idempotency-Key', sameKey)
      .send(body);
    expect(otherUser.status).toBe(201);
    expect(otherUser.body.data.id).not.toBe(a.body.data.id);
    createdOrderIds.push(otherUser.body.data.id);
  });

  it('cancelling an order restores stock and coupon use EXACTLY once (even concurrently)', async () => {
    const stockBefore = (await prisma.productVariant.findUniqueOrThrow({ where: { id: varMainId } })).stock;

    const createRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust2Token}`)
      .set('Idempotency-Key', `cancel-once-${suffix}`)
      .send({
        ...baseShipping,
        items: [{ variantId: varMainId, quantity: 1 }],
        couponCode: limitedCouponCode,
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);

    // Coupon is exhausted for cust1 while active
    const blockedQuote = await request(app)
      .post('/api/v1/orders/quote')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ items: [{ variantId: varMainId, quantity: 1 }], couponCode: limitedCouponCode });
    expect(blockedQuote.body.data.couponError.code).toBe('COUPON_LIMIT_REACHED');

    // Two concurrent cancels: exactly one succeeds, one gets 409
    const [c1, c2] = await Promise.all([
      request(app).post(`/api/v1/orders/${orderId}/cancel`).set('Authorization', `Bearer ${cust2Token}`).send({}),
      request(app).post(`/api/v1/orders/${orderId}/cancel`).set('Authorization', `Bearer ${cust2Token}`).send({}),
    ]);
    expect([c1.status, c2.status].sort()).toEqual([200, 409]);

    const stockAfter = (await prisma.productVariant.findUniqueOrThrow({ where: { id: varMainId } })).stock;
    expect(stockAfter).toBe(stockBefore);

    const cancelMovements = await prisma.stockMovement.count({
      where: { orderId, type: 'ORDER_CANCELLED' },
    });
    expect(cancelMovements).toBe(1);

    // Coupon usage was released and is usable again
    const usage = await prisma.couponUsage.findUnique({ where: { orderId } });
    expect(usage?.releasedAt).not.toBeNull();

    const reusedQuote = await request(app)
      .post('/api/v1/orders/quote')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ items: [{ variantId: varMainId, quantity: 1 }], couponCode: limitedCouponCode });
    expect(reusedQuote.body.data.coupon?.code).toBe(limitedCouponCode);
  });

  it('prevents customers from accessing another customer orders or addresses', async () => {
    const orderId = createdOrderIds[0]!;
    const otherOrder = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${cust2Token}`);
    expect(otherOrder.status).toBe(404);

    const otherCancel = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${cust2Token}`)
      .send({});
    expect(otherCancel.status).toBe(404);

    const otherAddrEdit = await request(app)
      .patch(`/api/v1/me/addresses/${cust1AddressId}`)
      .set('Authorization', `Bearer ${cust2Token}`)
      .send({ city: 'Hacked' });
    expect(otherAddrEdit.status).toBe(404);

    const otherAddrDel = await request(app)
      .delete(`/api/v1/me/addresses/${cust1AddressId}`)
      .set('Authorization', `Bearer ${cust2Token}`);
    expect(otherAddrDel.status).toBe(404);
  });

  it('validates bank transfer receipt ownership, privacy, and blocks cancelled/paid orders', async () => {
    const createRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .set('Idempotency-Key', `receipt-test-${suffix}`)
      .send({
        ...baseShipping,
        paymentMethod: 'BANK_TRANSFER',
        items: [{ variantId: varMainId, quantity: 1 }],
      });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.id as string;
    createdOrderIds.push(orderId);

    const cloudName = env.CLOUDINARY_CLOUD_NAME!;
    const folder = env.CLOUDINARY_FOLDER;

    // Reject file belonging to a DIFFERENT order
    const wrongFolder = await request(app)
      .post(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        publicId: `${folder}/receipts/other-order-id/pic`,
        url: `https://res.cloudinary.com/${cloudName}/image/authenticated/s--abc--/${folder}/receipts/other-order-id/pic`,
      });
    expect(wrongFolder.status).toBe(400);
    expect(wrongFolder.body.error.code).toBe('INVALID_RECEIPT_FILE');

    // Accept valid receipt belonging to THIS order
    const validPublicId = `${folder}/receipts/${orderId}/receipt1`;
    const okAttach = await request(app)
      .post(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        publicId: validPublicId,
        url: `https://res.cloudinary.com/${cloudName}/image/authenticated/s--abc--/${validPublicId}`,
      });
    expect(okAttach.status).toBe(200);
    expect(okAttach.body.data.paymentStatus).toBe('AWAITING_CONFIRMATION');
    expect(okAttach.body.data.hasReceipt).toBe(true);

    // Owner and Admin can view receipt; another customer CANNOT
    const ownerView = await request(app)
      .get(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${cust1Token}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.data.url).toContain('res.cloudinary.com');

    const adminView = await request(app)
      .get(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminView.status).toBe(200);

    const strangerView = await request(app)
      .get(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${cust2Token}`);
    expect(strangerView.status).toBe(404);

    // Block upload when PAID
    await prisma.order.update({ where: { id: orderId }, data: { paymentStatus: 'PAID' } });
    const paidUpload = await request(app)
      .post(`/api/v1/orders/${orderId}/receipt`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        publicId: validPublicId,
        url: `https://res.cloudinary.com/${cloudName}/image/authenticated/s--abc--/${validPublicId}`,
      });
    expect(paidUpload.status).toBe(400);
    expect(paidUpload.body.error.code).toBe('RECEIPT_UPLOAD_NOT_ALLOWED');

    // Block upload when CANCELLED
    await prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus: 'UNPAID', status: 'CANCELLED' },
    });
    const cancelledUpload = await request(app)
      .post(`/api/v1/orders/${orderId}/receipt-signature`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({});
    expect(cancelledUpload.status).toBe(400);
    expect(cancelledUpload.body.error.code).toBe('RECEIPT_UPLOAD_NOT_ALLOWED');
  });

  it('merges guest cart idempotently (retry does not double) and caps at stock', async () => {
    // varMergeId has stock = 2. Request 5 -> capped to 2. Repeat merge -> stays 2!
    const m1 = await request(app)
      .post('/api/v1/cart/merge')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ items: [{ variantId: varMergeId, quantity: 5 }] });
    expect(m1.status).toBe(200);
    const item1 = m1.body.data.cart.items.find(
      (i: { variantId: string }) => i.variantId === varMergeId,
    );
    expect(item1.quantity).toBe(2);
    expect(m1.body.data.adjusted).toHaveLength(1);

    // Retry same merge -> MUST stay 2 (not 4!)
    const m2 = await request(app)
      .post('/api/v1/cart/merge')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ items: [{ variantId: varMergeId, quantity: 2 }] });
    expect(m2.status).toBe(200);
    const item2 = m2.body.data.cart.items.find(
      (i: { variantId: string }) => i.variantId === varMergeId,
    );
    expect(item2.quantity).toBe(2);
  });

  it('supports wishlist toggle and enforces delivered-only customer reviews', async () => {
    const wAdd = await request(app)
      .post(`/api/v1/wishlist/${productId}`)
      .set('Authorization', `Bearer ${cust1Token}`);
    expect(wAdd.status).toBe(201);
    expect(wAdd.body.data).toHaveLength(1);

    const wDel = await request(app)
      .delete(`/api/v1/wishlist/${productId}`)
      .set('Authorization', `Bearer ${cust1Token}`);
    expect(wDel.status).toBe(200);
    expect(wDel.body.data).toHaveLength(0);

    // Review before delivery must fail 403
    const beforeDeliv = await request(app)
      .post(`/api/v1/products/${productId}/reviews`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ rating: 5, comment: 'Zo‘r ko‘ylak ekan!' });
    expect(beforeDeliv.status).toBe(403);

    // Admin cannot write reviews
    const adminRev = await request(app)
      .post(`/api/v1/products/${productId}/reviews`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5, comment: 'Admin fikri mumkin emas!' });
    expect(adminRev.status).toBe(403);

    // Mark an order owned by cust1 as DELIVERED, then review succeeds as PENDING
    await prisma.order.update({
      where: { id: createdOrderIds[0]! },
      data: { status: 'DELIVERED' },
    });
    const okRev = await request(app)
      .post(`/api/v1/products/${productId}/reviews`)
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ rating: 5, comment: 'Zo‘r ko‘ylak ekan!' });
    expect(okRev.status).toBe(201);
    expect(okRev.body.data.status).toBe('PENDING');
  });
});
