import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { STORE_NAME } from '@bella/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient, type Audience, type ProductStatus } from '../src/generated/prisma/client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
const backendEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(backendEnvPath)) dotenv.config({ path: backendEnvPath });
if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath, override: false });

const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL or DIRECT_URL is required to run seed');
}

const isProduction = process.env.NODE_ENV === 'production';

const pool = new pg.Pool({ connectionString: databaseUrl });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’ʻ`]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const CATEGORIES = [
  { name: "Ko'ylaklar", slug: 'koylaklar', sortOrder: 1 },
  { name: 'Bluzkalar va koftalar', slug: 'bluzkalar-va-koftalar', sortOrder: 2 },
  { name: 'Yubkalar', slug: 'yubkalar', sortOrder: 3 },
  { name: 'Shimlar va jinsilar', slug: 'shimlar-va-jinsilar', sortOrder: 4 },
  { name: 'Ustki kiyimlar', slug: 'ustki-kiyimlar', sortOrder: 5 },
  { name: 'Sport kiyimlar', slug: 'sport-kiyimlar', sortOrder: 6 },
  { name: 'Qizaloqlar uchun', slug: 'qizaloqlar-uchun', sortOrder: 7 },
  { name: 'Aksessuarlar', slug: 'aksessuarlar', sortOrder: 8 },
];

const COLOR_MAP: Record<string, string> = {
  "Mayin pushti": '#F8C8DC',
  'Oq': '#FFFFFF',
  'Krem': '#FFF5EB',
  'Qora': '#292329',
  'Bej': '#E5D3C0',
  'Moviy': '#B8D4E8',
  'Lavanda': '#D7C9E8',
  'Zaytun': '#9EA98F',
};

interface SeedProductDef {
  name: string;
  categorySlug: string;
  audience: Audience;
  price: number;
  discountPrice: number | null;
  status: ProductStatus;
  colors: string[];
  sizes: string[];
  description: string;
}

const PRODUCT_DEFS: SeedProductDef[] = [
  {
    name: "Atlas midi ko'ylak",
    categorySlug: 'koylaklar',
    audience: 'WOMEN',
    price: 420000,
    discountPrice: 360000,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Krem'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Yengil atlas matodan tikilgan nafis midi ko'ylak. Kundalik va bayramona uchrashuvlar uchun juda qulay.",
  },
  {
    name: "Gullik shifon ko'ylak",
    categorySlug: 'koylaklar',
    audience: 'WOMEN',
    price: 380000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Oq', 'Mayin pushti'],
    sizes: ['S', 'M', 'L'],
    description: "Bahorgi gulli naqshli shifon ko'ylak. Nafas oladigan astar bilan.",
  },
  {
    name: "Klasik qora mini ko'ylak",
    categorySlug: 'koylaklar',
    audience: 'WOMEN',
    price: 350000,
    discountPrice: 299000,
    status: 'PUBLISHED',
    colors: ['Qora', 'Bej'],
    sizes: ['XS', 'S', 'M'],
    description: "Zamonaviy kesimdagi minimalist mini ko'ylak. Har qanday jaket bilan osongina uyg'unlashadi.",
  },
  {
    name: "Kechki baxmal ko'ylak",
    categorySlug: 'koylaklar',
    audience: 'WOMEN',
    price: 540000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Qora', 'Lavanda'],
    sizes: ['S', 'M', 'L'],
    description: "Maxsus kechalar uchun yumshoq baxmal matodan nafis ko'ylak.",
  },
  {
    name: "Paxtali yozgi sarafan",
    categorySlug: 'koylaklar',
    audience: 'TEEN_GIRLS',
    price: 260000,
    discountPrice: 220000,
    status: 'PUBLISHED',
    colors: ['Krem', 'Moviy'],
    sizes: ['XS', 'S', 'M'],
    description: "Issiq kunlar uchun 100% paxta matodan tayyorlangan yengil sarafan.",
  },
  {
    name: "Ipaksimon yoqali bluzka",
    categorySlug: 'bluzkalar-va-koftalar',
    audience: 'WOMEN',
    price: 240000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Oq', 'Mayin pushti'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Ofis va kundalik obrazlar uchun yumshoq ipaksimon bluzka.",
  },
  {
    name: "Tugmali zig'ir kofta",
    categorySlug: 'bluzkalar-va-koftalar',
    audience: 'WOMEN',
    price: 220000,
    discountPrice: 185000,
    status: 'PUBLISHED',
    colors: ['Bej', 'Oq'],
    sizes: ['S', 'M', 'L'],
    description: "Tabiiy zig'ir tolali, issiqda salqin tutadigan erkin kofta.",
  },
  {
    name: "Yengil trikotaj kardigan",
    categorySlug: 'bluzkalar-va-koftalar',
    audience: 'WOMEN',
    price: 290000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Krem', 'Zaytun'],
    sizes: ['S', 'M', 'L'],
    description: "Yumshoq trikotajdan to'qilgan tugmali kardigan. Salqin oqshomlar uchun ideal.",
  },
  {
    name: "Oversize paxta ko'ylak-bluzka",
    categorySlug: 'bluzkalar-va-koftalar',
    audience: 'TEEN_GIRLS',
    price: 195000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Oq', 'Moviy'],
    sizes: ['XS', 'S', 'M'],
    description: "Erkin bichimdagi zamonaviy paxta ko'ylak-bluzka.",
  },
  {
    name: "Plisse midi yubka",
    categorySlug: 'yubkalar',
    audience: 'WOMEN',
    price: 280000,
    discountPrice: 235000,
    status: 'PUBLISHED',
    colors: ['Bej', 'Mayin pushti', 'Qora'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Nafis mayda burmali plisse yubka. Harakatda chiroyli oqim beradi.",
  },
  {
    name: "Atlas slip yubka",
    categorySlug: 'yubkalar',
    audience: 'WOMEN',
    price: 260000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Krem', 'Qora'],
    sizes: ['XS', 'S', 'M'],
    description: "Bel qismi yumshoq elastikli atlas yubka.",
  },
  {
    name: "Jinsi mini yubka",
    categorySlug: 'yubkalar',
    audience: 'TEEN_GIRLS',
    price: 210000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Moviy', 'Oq'],
    sizes: ['XS', 'S', 'M'],
    description: "Qalin sifatli denimdan tikilgan yoshlarbop yubka.",
  },
  {
    name: "Tweed qisqa yubka",
    categorySlug: 'yubkalar',
    audience: 'WOMEN',
    price: 275000,
    discountPrice: 230000,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Bej'],
    sizes: ['S', 'M', 'L'],
    description: "Klassik uslubdagi astarli tweed yubka.",
  },
  {
    name: "Keng bichimli palazzo shim",
    categorySlug: 'shimlar-va-jinsilar',
    audience: 'WOMEN',
    price: 340000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Bej', 'Qora', 'Krem'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Baland belli va uzun qilib ko'rsatuvchi keng bichimli shim.",
  },
  {
    name: "Mom-fit klassik jinsi",
    categorySlug: 'shimlar-va-jinsilar',
    audience: 'WOMEN',
    price: 320000,
    discountPrice: 270000,
    status: 'PUBLISHED',
    colors: ['Moviy', 'Qora'],
    sizes: ['S', 'M', 'L'],
    description: "Kundalik kiyish uchun qulay va mustahkam mom-fit jinsi.",
  },
  {
    name: "To'g'ri bichimli ofis shimi",
    categorySlug: 'shimlar-va-jinsilar',
    audience: 'WOMEN',
    price: 310000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Qora', 'Bej'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Chiziqli klassik ofis shimi. G'ijimlanmaydigan sifatli mato.",
  },
  {
    name: "Kargoli yoshlar jinsisi",
    categorySlug: 'shimlar-va-jinsilar',
    audience: 'TEEN_GIRLS',
    price: 295000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Moviy', 'Zaytun'],
    sizes: ['XS', 'S', 'M'],
    description: "Yon cho'ntakli qulay kargo jinsi shim.",
  },
  {
    name: "Klassik bej trench paltosi",
    categorySlug: 'ustki-kiyimlar',
    audience: 'WOMEN',
    price: 680000,
    discountPrice: 590000,
    status: 'PUBLISHED',
    colors: ['Bej', 'Krem'],
    sizes: ['S', 'M', 'L'],
    description: "Suv o'tkazmaydigan matodan kamarli bahor-kuz trench paltosi.",
  },
  {
    name: "Yumshoq bukle jaket",
    categorySlug: 'ustki-kiyimlar',
    audience: 'WOMEN',
    price: 490000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Oq'],
    sizes: ['XS', 'S', 'M'],
    description: "Zamonaviy kalta bichimli bukle jaket. Zarif tugmalar bilan.",
  },
  {
    name: "Yengil denim kurtka",
    categorySlug: 'ustki-kiyimlar',
    audience: 'TEEN_GIRLS',
    price: 390000,
    discountPrice: 340000,
    status: 'PUBLISHED',
    colors: ['Moviy', 'Oq'],
    sizes: ['XS', 'S', 'M', 'L'],
    description: "Har faslga mos klassik jinsi kurtka.",
  },
  {
    name: "Yumshoq futer sport kostyumi",
    categorySlug: 'sport-kiyimlar',
    audience: 'WOMEN',
    price: 460000,
    discountPrice: 399000,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Bej', 'Zaytun'],
    sizes: ['S', 'M', 'L'],
    description: "Xudi va jogger shimdan iborat qulay sport kostyumi.",
  },
  {
    name: "Oversize paxtali xudi",
    categorySlug: 'sport-kiyimlar',
    audience: 'TEEN_GIRLS',
    price: 250000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Lavanda', 'Krem'],
    sizes: ['XS', 'S', 'M'],
    description: "Yumshoq ichki qatlamli issiq xudi.",
  },
  {
    name: "Elastik fitness top va leggins",
    categorySlug: 'sport-kiyimlar',
    audience: 'WOMEN',
    price: 320000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Qora', 'Mayin pushti'],
    sizes: ['XS', 'S', 'M'],
    description: "Yoga va fitnes mashg'ulotlari uchun nafas oladigan to'plam.",
  },
  {
    name: "Tulli bayram ko'ylagi",
    categorySlug: 'qizaloqlar-uchun',
    audience: 'GIRLS',
    price: 290000,
    discountPrice: 245000,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Oq'],
    sizes: ['104', '116', '128'],
    description: "Qizaloqlar uchun paxta astarli yengil tulli ko'ylak.",
  },
  {
    name: "Gullik bolalar sarafani",
    categorySlug: 'qizaloqlar-uchun',
    audience: 'GIRLS',
    price: 185000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Krem', 'Lavanda'],
    sizes: ['98', '104', '116'],
    description: "Yumshoq paxtadan tikilgan qulay yozgi sarafan.",
  },
  {
    name: "Qizaloqlar paxta komplekti",
    categorySlug: 'qizaloqlar-uchun',
    audience: 'GIRLS',
    price: 215000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Moviy'],
    sizes: ['104', '116', '128'],
    description: "Futbolka va yumshoq shimdan iborat kundalik komplekt.",
  },
  {
    name: "Bolalar trikotaj jemperi",
    categorySlug: 'qizaloqlar-uchun',
    audience: 'GIRLS',
    price: 175000,
    discountPrice: 149000,
    status: 'PUBLISHED',
    colors: ['Bej', 'Mayin pushti'],
    sizes: ['98', '104', '116'],
    description: "Teri uchun yumshoq va issiq trikotaj jemper.",
  },
  {
    name: "Ipaksimon sharf-ro'mol",
    categorySlug: 'aksessuarlar',
    audience: 'WOMEN',
    price: 95000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Krem', 'Lavanda'],
    sizes: ['ONE'],
    description: "Nafis naqshli yengil sharf. Har qanday obrazga nafislik qo'shadi.",
  },
  {
    name: "Minimalist charm kamar",
    categorySlug: 'aksessuarlar',
    audience: 'WOMEN',
    price: 120000,
    discountPrice: 99000,
    status: 'PUBLISHED',
    colors: ['Qora', 'Bej'],
    sizes: ['S', 'M', 'L'],
    description: "Klassik metall tokali nozik kamar.",
  },
  {
    name: "Bantli soch tasmasi",
    categorySlug: 'aksessuarlar',
    audience: 'GIRLS',
    price: 45000,
    discountPrice: null,
    status: 'PUBLISHED',
    colors: ['Mayin pushti', 'Oq', 'Lavanda'],
    sizes: ['ONE'],
    description: "Yumshoq atlas matodan tayyorlangan soch tasmasi.",
  },
];

async function main() {
  console.log('Seeding Bella Style database...');

  // 1. Store settings (always ensured)
  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      storeName: STORE_NAME,
      phone: '+998901234567',
      email: 'info@bellastyle.uz',
      address: "Toshkent sh., Amir Temur ko'chasi, 15",
      workingHours: 'Har kuni 09:00 – 21:00',
      socialLinks: {
        instagram: 'https://instagram.com/bellastyle.uz',
        telegram: 'https://t.me/bellastyle_uz',
      },
      deliveryFee: 30000,
      freeDeliveryThreshold: 500000,
      lowStockThreshold: 3,
      bankTransferDetails: {
        bankName: 'Kapitalbank',
        cardNumber: '8600 0000 0000 0000',
        holderName: 'BELLA STYLE MCHJ',
        note: "To'lov chekini yuklaganingizdan so'ng buyurtma tasdiqlanadi.",
      },
      heroBanner: {
        title: "Nafislik har bir detalda",
        subtitle: "Ayollar va qizlar uchun zamonaviy, minimal va qulay kiyimlar kolleksiyasi.",
        ctaLabel: 'Katalogni ko‘rish',
        ctaHref: '/shop',
        imageUrl: null,
      },
    },
  });

  // 2. First admin from environment variables (safe in any environment)
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@bellastyle.uz').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
  const adminName = process.env.ADMIN_NAME ?? `${STORE_NAME} Admin`;
  const adminPhone = process.env.ADMIN_PHONE ?? '+998900000001';
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN' },
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      fullName: adminName,
      phone: adminPhone,
      role: 'ADMIN',
    },
  });
  console.log(`Admin ensured: ${adminEmail}`);

  if (isProduction) {
    console.log('Production mode detected: skipping demo catalog, coupons, and sample orders.');
    return;
  }

  // 3. Categories (8)
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder, isActive: true },
      create: {
        name: cat.name,
        slug: cat.slug,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }
  console.log(`Categories seeded: ${CATEGORIES.length}`);

  // 4. Products (30) with variants
  const seededVariantIds: { id: string; productId: string; productName: string; size: string; color: string; sku: string; price: number; regularPrice: number }[] = [];

  for (let i = 0; i < PRODUCT_DEFS.length; i++) {
    const def = PRODUCT_DEFS[i]!;
    const categoryId = categoryMap.get(def.categorySlug);
    if (!categoryId) continue;

    const slug = slugify(def.name);
    const product = await prisma.product.upsert({
      where: { slug },
      update: {
        name: def.name,
        description: def.description,
        price: def.price,
        discountPrice: def.discountPrice,
        audience: def.audience,
        status: def.status,
        categoryId,
      },
      create: {
        categoryId,
        name: def.name,
        slug,
        description: def.description,
        price: def.price,
        discountPrice: def.discountPrice,
        audience: def.audience,
        status: def.status,
        sizeGuide: {
          unit: 'cm',
          rows: [
            { size: 'XS', chest: '82-85', waist: '62-65', hips: '88-91' },
            { size: 'S', chest: '86-89', waist: '66-69', hips: '92-95' },
            { size: 'M', chest: '90-93', waist: '70-73', hips: '96-99' },
            { size: 'L', chest: '94-98', waist: '74-78', hips: '100-104' },
          ],
        },
      },
    });

    for (let cIdx = 0; cIdx < def.colors.length; cIdx++) {
      const color = def.colors[cIdx]!;
      const colorHex = COLOR_MAP[color] ?? '#F8C8DC';
      for (let sIdx = 0; sIdx < def.sizes.length; sIdx++) {
        const size = def.sizes[sIdx]!;
        const sku = `BS-${String(i + 1).padStart(2, '0')}-${cIdx + 1}-${size.toUpperCase()}`;
        // Create a realistic stock mix including a few low-stock (<=3) and 1 out-of-stock variant
        const stock = (i + cIdx + sIdx) % 11 === 0 ? 0 : (i + cIdx + sIdx) % 7 === 0 ? 2 : 8 + ((i * 3 + sIdx) % 10);

        const variant = await prisma.productVariant.upsert({
          where: { sku },
          update: { colorHex },
          create: {
            productId: product.id,
            size,
            color,
            colorHex,
            sku,
            stock,
          },
        });

        if (stock > 0 && seededVariantIds.length < 10) {
          seededVariantIds.push({
            id: variant.id,
            productId: product.id,
            productName: product.name,
            size: variant.size,
            color: variant.color,
            sku: variant.sku,
            price: def.discountPrice ?? def.price,
            regularPrice: def.price,
          });
        }
      }
    }
  }
  console.log(`Products seeded: ${PRODUCT_DEFS.length}`);

  // 5. Coupons (2)
  const now = new Date();
  const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const coupon1 = await prisma.coupon.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      discountPercent: 10,
      minOrderAmount: 200000,
      maxUsageTotal: 200,
      maxUsagePerUser: 1,
      startsAt: now,
      expiresAt: nextYear,
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { code: 'BAHOR15' },
    update: {},
    create: {
      code: 'BAHOR15',
      discountPercent: 15,
      minOrderAmount: 400000,
      maxUsageTotal: 100,
      maxUsagePerUser: 2,
      startsAt: now,
      expiresAt: nextYear,
      isActive: true,
    },
  });
  console.log('Coupons seeded: WELCOME10, BAHOR15');

  // 6. Demo customer & sample orders (idempotent)
  const demoCustomerEmail = 'malika@example.com';
  const customerHash = await bcrypt.hash('Customer123!', 12);
  const demoCustomer = await prisma.user.upsert({
    where: { email: demoCustomerEmail },
    update: {},
    create: {
      email: demoCustomerEmail,
      passwordHash: customerHash,
      fullName: 'Malika Karimova',
      phone: '+998901112233',
      role: 'CUSTOMER',
    },
  });

  const existingOrder1 = await prisma.order.findUnique({ where: { orderNumber: 'BS-000001' } });
  if (!existingOrder1 && seededVariantIds.length >= 2) {
    const v1 = seededVariantIds[0]!;
    const v2 = seededVariantIds[1]!;
    const subtotal = v1.price + v2.price;
    const discountAmount = Math.round(subtotal * 0.1);
    const deliveryFee = subtotal - discountAmount >= 500000 ? 0 : 30000;
    const total = subtotal - discountAmount + deliveryFee;

    await prisma.order.create({
      data: {
        orderNumber: 'BS-000001',
        userId: demoCustomer.id,
        couponId: coupon1.id,
        couponCode: coupon1.code,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal,
        discountAmount,
        deliveryFee,
        total,
        recipientName: demoCustomer.fullName,
        recipientPhone: '+998901112233',
        region: 'Toshkent shahri',
        city: 'Yunusobod tumani',
        street: "Amir Temur ko'chasi, 45-uy, 12-xonadon",
        items: {
          create: [
            {
              variantId: v1.id,
              productId: v1.productId,
              productName: v1.productName,
              size: v1.size,
              color: v1.color,
              sku: v1.sku,
              unitPrice: v1.price,
              regularPrice: v1.regularPrice,
              quantity: 1,
              lineTotal: v1.price,
            },
            {
              variantId: v2.id,
              productId: v2.productId,
              productName: v2.productName,
              size: v2.size,
              color: v2.color,
              sku: v2.sku,
              unitPrice: v2.price,
              regularPrice: v2.regularPrice,
              quantity: 1,
              lineTotal: v2.price,
            },
          ],
        },
        statusHistory: {
          create: [
            { fromStatus: null, toStatus: 'PENDING', note: 'Buyurtma yaratildi' },
            { fromStatus: 'PENDING', toStatus: 'CONFIRMED', note: 'Operator tasdiqladi' },
            { fromStatus: 'CONFIRMED', toStatus: 'DELIVERED', note: 'Yetkazib berildi' },
          ],
        },
      },
    });
    console.log('Sample order BS-000001 created');
  }

  const existingOrder2 = await prisma.order.findUnique({ where: { orderNumber: 'BS-000002' } });
  if (!existingOrder2 && seededVariantIds.length >= 3) {
    const v3 = seededVariantIds[2]!;
    const subtotal = v3.price * 2;
    const deliveryFee = subtotal >= 500000 ? 0 : 30000;
    const total = subtotal + deliveryFee;

    await prisma.order.create({
      data: {
        orderNumber: 'BS-000002',
        userId: demoCustomer.id,
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        paymentMethod: 'BANK_TRANSFER',
        subtotal,
        discountAmount: 0,
        deliveryFee,
        total,
        recipientName: demoCustomer.fullName,
        recipientPhone: '+998901112233',
        region: 'Toshkent shahri',
        city: 'Mirzo Ulug‘bek tumani',
        street: "Buyuk Ipak Yo'li, 102-uy",
        items: {
          create: [
            {
              variantId: v3.id,
              productId: v3.productId,
              productName: v3.productName,
              size: v3.size,
              color: v3.color,
              sku: v3.sku,
              unitPrice: v3.price,
              regularPrice: v3.regularPrice,
              quantity: 2,
              lineTotal: subtotal,
            },
          ],
        },
        statusHistory: {
          create: [{ fromStatus: null, toStatus: 'PENDING', note: 'Buyurtma yaratildi' }],
        },
      },
    });
    console.log('Sample order BS-000002 created');
  }

  // Advance order_number_seq past sample orders if it exists
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_class WHERE relkind = 'S' AND relname = 'order_number_seq') THEN
        PERFORM setval('order_number_seq', GREATEST(COALESCE((SELECT last_value FROM order_number_seq), 1), 2));
      END IF;
    END $$;
  `);

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
