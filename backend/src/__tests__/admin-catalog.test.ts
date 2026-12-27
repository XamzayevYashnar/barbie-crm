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

describe.skipIf(!hasDatabase)('Admin Catalog & Cloudinary Uploads Integration Tests', async () => {
  const { createApp } = await import('../app.js');
  const { prisma, disconnectDb } = await import('../config/db.js');
  const { hashPassword } = await import('../utils/crypto.js');
  const { env } = await import('../config/env.js');

  const app = createApp();
  const suffix = crypto.randomBytes(4).toString('hex');
  const adminEmail = `catalog-admin-${suffix}@example.com`;
  const customerEmail = `catalog-cust-${suffix}@example.com`;

  let adminToken = '';
  let customerToken = '';
  let customerId = '';

  const createdCategoryIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    const [adminHash, custHash] = await Promise.all([
      hashPassword('AdminPass123!'),
      hashPassword('CustPass123!'),
    ]);

    await prisma.user.create({
      data: {
        email: adminEmail,
        fullName: 'Catalog Admin',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    });

    const cust = await prisma.user.create({
      data: {
        email: customerEmail,
        fullName: 'Catalog Customer',
        passwordHash: custHash,
        role: 'CUSTOMER',
      },
    });
    customerId = cust.id;

    const [adminLogin, custLogin] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({
        email: adminEmail,
        password: 'AdminPass123!',
      }),
      request(app).post('/api/v1/auth/login').send({
        email: customerEmail,
        password: 'CustPass123!',
      }),
    ]);

    adminToken = adminLogin.body.data.accessToken as string;
    customerToken = custLogin.body.data.accessToken as string;
  });

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdProductIds.length > 0) {
      const variants = await prisma.productVariant.findMany({
        where: { productId: { in: createdProductIds } },
        select: { id: true },
      });
      const variantIds = variants.map((v) => v.id);
      if (variantIds.length > 0) {
        await prisma.stockMovement.deleteMany({ where: { variantId: { in: variantIds } } });
      }
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    await prisma.user.deleteMany({ where: { email: { in: [adminEmail, customerEmail] } } });
    await disconnectDb();
  });

  it('enforces admin auth on catalog and upload endpoints', async () => {
    const unauth = await request(app).get('/api/v1/admin/categories');
    expect(unauth.status).toBe(401);

    const custCat = await request(app)
      .get('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custCat.status).toBe(403);

    const custProd = await request(app)
      .get('/api/v1/admin/products')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custProd.status).toBe(403);

    const custSig = await request(app)
      .post('/api/v1/admin/uploads/signature')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ folder: 'products' });
    expect(custSig.status).toBe(403);
  });

  it('generates Cloudinary signed upload parameters and has no local/dev upload routes', async () => {
    const sigRes = await request(app)
      .post('/api/v1/admin/uploads/signature')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ folder: 'products' });

    expect(sigRes.status).toBe(200);
    const data = sigRes.body.data;
    expect(data.uploadUrl).toBe(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    );
    expect(data.cloudName).toBe(env.CLOUDINARY_CLOUD_NAME);
    expect(data.apiKey).toBe(env.CLOUDINARY_API_KEY);
    expect(data.folder).toBe(`${env.CLOUDINARY_FOLDER}/products`);
    expect(data.allowedFormats).toBe('jpg,jpeg,png,webp');

    const expectedSig = crypto
      .createHash('sha1')
      .update(
        `allowed_formats=${data.allowedFormats}&folder=${data.folder}&timestamp=${data.timestamp}${env.CLOUDINARY_API_SECRET}`,
        'utf8',
      )
      .digest('hex');
    expect(data.signature).toBe(expectedSig);

    const localRes = await request(app)
      .post('/api/v1/admin/uploads/local')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(localRes.status).toBe(404);

    const devRes = await request(app).get('/api/v1/uploads/dev/sample.jpg');
    expect(devRes.status).toBe(404);
  });

  it('supports category CRUD and prevents deleting a category that has products', async () => {
    const catSlug = `test-cat-${suffix}`;
    const createRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Test Kategoriya',
        slug: catSlug,
        sortOrder: 5,
        isActive: true,
      });
    expect(createRes.status).toBe(201);
    const categoryId = createRes.body.data.id as string;
    createdCategoryIds.push(categoryId);

    const dupSlugRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate Slug',
        slug: catSlug,
      });
    expect(dupSlugRes.status).toBe(409);

    const listRes = await request(app)
      .get('/api/v1/admin/categories')
      .query({ search: catSlug, isActive: 'true' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const emptyCatRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: "Bo'sh kategoriya",
        slug: `empty-cat-${suffix}`,
      });
    expect(emptyCatRes.status).toBe(201);
    const emptyCatId = emptyCatRes.body.data.id as string;

    const delEmpty = await request(app)
      .delete(`/api/v1/admin/categories/${emptyCatId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delEmpty.status).toBe(200);
    expect(delEmpty.body.data.deleted).toBe(true);
  });

  it('prevents publishing a product without active variants even when PATCH omits variants', async () => {
    const categoryId = createdCategoryIds[0]!;
    const prodSlug = `draft-only-${suffix}`;

    // Create as DRAFT with 0 variants -> allowed
    const createDraft = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Qoralama Libos',
        slug: prodSlug,
        description: "Kamida o'nta belgidan iborat mahsulot tavsifi.",
        price: 250000,
        categoryId,
        audience: 'WOMEN',
        status: 'DRAFT',
        images: [],
        variants: [],
      });
    expect(createDraft.status).toBe(201);
    const productId = createDraft.body.data.id as string;
    createdProductIds.push(productId);

    // Direct create as PUBLISHED with 0 variants -> 400
    const createPubNoVar = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Nashrsiz Libos',
        slug: `pub-no-var-${suffix}`,
        description: "Kamida o'nta belgidan iborat mahsulot tavsifi.",
        price: 250000,
        categoryId,
        audience: 'WOMEN',
        status: 'PUBLISHED',
        images: [],
        variants: [],
      });
    expect(createPubNoVar.status).toBe(400);

    // PATCH status -> PUBLISHED without sending variants -> must fail 400!
    const patchPublish = await request(app)
      .patch(`/api/v1/admin/products/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(patchPublish.status).toBe(400);
    expect(patchPublish.body.error.code).toBe('NO_ACTIVE_VARIANTS');
  });

  it('creates and publishes a product with 2 colors and 3 sizes, duplicates, and archives if in orders', async () => {
    const categoryId = createdCategoryIds[0]!;
    const prodSlug = `atlas-dress-${suffix}`;

    const variants = [
      { color: 'Pushti', colorHex: '#F8C8DC', size: 'S', sku: `ATL-${suffix}-P-S`, stock: 5 },
      { color: 'Pushti', colorHex: '#F8C8DC', size: 'M', sku: `ATL-${suffix}-P-M`, stock: 4 },
      { color: 'Pushti', colorHex: '#F8C8DC', size: 'L', sku: `ATL-${suffix}-P-L`, stock: 2 },
      { color: 'Oq', colorHex: '#FFFFFF', size: 'S', sku: `ATL-${suffix}-O-S`, stock: 3 },
      { color: 'Oq', colorHex: '#FFFFFF', size: 'M', sku: `ATL-${suffix}-O-M`, stock: 6 },
      { color: 'Oq', colorHex: '#FFFFFF', size: 'L', sku: `ATL-${suffix}-O-L`, stock: 1 },
    ];

    const createRes = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: "Atlas Ko'ylak",
        slug: prodSlug,
        description: "Nafis atlas matodan tikilgan zamonaviy ko'ylak.",
        price: 350000,
        discountPrice: 299000,
        categoryId,
        audience: 'WOMEN',
        status: 'PUBLISHED',
        sizeGuide: {
          unit: 'cm',
          rows: [{ size: 'S', chest: '84-88', waist: '64-68', length: '110' }],
        },
        images: [
          {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
            publicId: 'bella-style/products/sample',
            color: 'Pushti',
            altText: 'Pushti atlas ko‘ylak',
            isMain: true,
          },
        ],
        variants,
      });

    expect(createRes.status).toBe(201);
    const product = createRes.body.data;
    createdProductIds.push(product.id);
    expect(product.status).toBe('PUBLISHED');
    expect(product.variants).toHaveLength(6);
    expect(product.totalStock).toBe(21);

    // Category with products cannot be deleted
    const delCat = await request(app)
      .delete(`/api/v1/admin/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCat.status).toBe(409);

    // Partial PATCH of name only must preserve images, variants, and PUBLISHED status
    const patchName = await request(app)
      .patch(`/api/v1/admin/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: "Yangilangan Atlas Ko'ylak" });
    expect(patchName.status).toBe(200);
    expect(patchName.body.data.status).toBe('PUBLISHED');
    expect(patchName.body.data.images).toHaveLength(1);
    expect(patchName.body.data.variants).toHaveLength(6);

    // Archiving all variants on a PUBLISHED product via PATCH must fail 400
    const patchArchiveAllVars = await request(app)
      .patch(`/api/v1/admin/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        variants: product.variants.map((v: { id: string; size: string; color: string; colorHex: string | null; sku: string; stock: number }) => ({
          id: v.id,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          sku: v.sku,
          stock: v.stock,
          isArchived: true,
        })),
      });
    expect(patchArchiveAllVars.status).toBe(400);
    expect(patchArchiveAllVars.body.error.code).toBe('NO_ACTIVE_VARIANTS');

    // Duplicate creates DRAFT copy with 0 stock
    const dupRes = await request(app)
      .post(`/api/v1/admin/products/${product.id}/duplicate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dupRes.status).toBe(201);
    const copyId = dupRes.body.data.id as string;
    createdProductIds.push(copyId);
    expect(dupRes.body.data.status).toBe('DRAFT');
    expect(dupRes.body.data.totalStock).toBe(0);
    expect(dupRes.body.data.variants).toHaveLength(6);

    // Delete copy (no orders) -> hard deleted
    const delCopy = await request(app)
      .delete(`/api/v1/admin/products/${copyId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCopy.status).toBe(200);
    expect(delCopy.body.data.deleted).toBe(true);
    createdProductIds.pop();

    // Link an order item to the product's first variant, then DELETE must archive instead
    const firstVariant = product.variants[0];
    const order = await prisma.order.create({
      data: {
        orderNumber: `BS-T${suffix.slice(0, 5).toUpperCase()}`,
        userId: customerId,
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal: 299000,
        discountAmount: 0,
        deliveryFee: 0,
        total: 299000,
        recipientName: 'Test Buyer',
        recipientPhone: '+998901234567',
        region: 'Toshkent shahri',
        city: 'Yunusobod',
        street: 'Test 1',
        items: {
          create: {
            productId: product.id,
            variantId: firstVariant.id,
            productName: product.name,
            size: firstVariant.size,
            color: firstVariant.color,
            sku: firstVariant.sku,
            unitPrice: 299000,
            regularPrice: 350000,
            quantity: 1,
            lineTotal: 299000,
          },
        },
      },
      select: { id: true },
    });
    createdOrderIds.push(order.id);

    const delOrdered = await request(app)
      .delete(`/api/v1/admin/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delOrdered.status).toBe(200);
    expect(delOrdered.body.data).toEqual({ archived: true, deleted: false });

    const afterDel = await request(app)
      .get(`/api/v1/admin/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(afterDel.status).toBe(200);
    expect(afterDel.body.data.status).toBe('ARCHIVED');
  });
});
