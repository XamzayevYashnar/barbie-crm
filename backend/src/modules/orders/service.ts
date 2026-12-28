import crypto from 'node:crypto';
import {
  ORDER_NUMBER_PREFIX,
  type BankTransferDetailsDto,
  type CancelOrderInput,
  type CreateOrderInput,
  type OrderDetailDto,
  type OrderListItemDto,
  type OrderQuoteDto,
  type OrderQuoteInput,
  type OrderQuoteItemDto,
  type ReceiptSignatureResponse,
  type ReceiptViewResponse,
  type UploadReceiptInput,
  type UserRole,
} from '@bella/shared';
import { prisma } from '../../config/db.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError, Errors } from '../../utils/errors.js';
import {
  computeDeliveryFee,
  effectiveUnitPrice,
  evaluateCoupon,
  parseBankTransferDetails,
  pickVariantImage,
} from './pricing.js';
import {
  assertReceiptBelongsToOrder,
  buildPrivateReceiptView,
  createReceiptUploadSignature,
} from './receipt.js';

function formatOrderNumber(seq: bigint | number): string {
  return `${ORDER_NUMBER_PREFIX}${String(seq).padStart(6, '0')}`;
}

function aggregateItems(items: Array<{ variantId: string; quantity: number }>) {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity);
  }
  return Array.from(map.entries())
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));
}

function computeIdempotencyHash(input: CreateOrderInput): string {
  const canonical = {
    items: aggregateItems(input.items),
    couponCode: input.couponCode ?? null,
    paymentMethod: input.paymentMethod,
    recipientName: input.recipientName,
    recipientPhone: input.recipientPhone,
    region: input.region,
    city: input.city,
    street: input.street,
    customerNote: input.customerNote ?? null,
    expectedTotal: input.expectedTotal ?? null,
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

function isReceiptUploadAllowed(order: {
  paymentMethod: string;
  status: string;
  paymentStatus: string;
}): boolean {
  return (
    order.paymentMethod === 'BANK_TRANSFER' &&
    order.status !== 'CANCELLED' &&
    order.paymentStatus !== 'PAID' &&
    order.paymentStatus !== 'REFUNDED'
  );
}

const orderDetailInclude = {
  items: { orderBy: { createdAt: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

type OrderDetailRow = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

function mapOrderDetail(
  order: OrderDetailRow,
  bankTransferDetails: BankTransferDetailsDto | null,
): OrderDetailDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    deliveryFee: order.deliveryFee,
    total: order.total,
    couponCode: order.couponCode,
    recipientName: order.recipientName,
    recipientPhone: order.recipientPhone,
    region: order.region,
    city: order.city,
    street: order.street,
    customerNote: order.customerNote,
    hasReceipt: Boolean(order.receiptPublicId),
    receiptNote: order.receiptNote,
    canCancel: order.status === 'PENDING',
    canUploadReceipt: isReceiptUploadAllowed(order),
    bankTransferDetails: order.paymentMethod === 'BANK_TRANSFER' ? bankTransferDetails : null,
    items: order.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      productId: item.productId,
      productName: item.productName,
      size: item.size,
      color: item.color,
      sku: item.sku,
      imageUrl: item.imageUrl,
      unitPrice: item.unitPrice,
      regularPrice: item.regularPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    statusHistory: order.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

async function getStoreConfig(tx: Prisma.TransactionClient | typeof prisma) {
  const settings = await tx.storeSettings.findUnique({
    where: { id: 'default' },
    select: {
      deliveryFee: true,
      freeDeliveryThreshold: true,
      bankTransferDetails: true,
    },
  });
  return {
    deliveryFee: settings?.deliveryFee ?? 30000,
    freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? 500000,
    bankTransferDetails: parseBankTransferDetails(settings?.bankTransferDetails),
  };
}

export async function getPaymentDetails(): Promise<{ bankTransferDetails: BankTransferDetailsDto | null }> {
  const config = await getStoreConfig(prisma);
  return { bankTransferDetails: config.bankTransferDetails };
}

export async function quoteOrder(
  userId: string | null,
  input: OrderQuoteInput,
): Promise<OrderQuoteDto> {
  const aggregated = aggregateItems(input.items);
  const variantIds = aggregated.map((i) => i.variantId);

  return prisma.$transaction(async (tx) => {
    const [config, variants] = await Promise.all([
      getStoreConfig(tx),
      tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: {
          product: {
            include: {
              category: { select: { isActive: true } },
              images: {
                orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
                select: { url: true, color: true, isMain: true },
              },
            },
          },
        },
      }),
    ]);

    const variantMap = new Map(variants.map((v) => [v.id, v]));
    const items: OrderQuoteItemDto[] = [];
    let subtotal = 0;
    let hasStockIssues = false;

    for (const reqItem of aggregated) {
      const v = variantMap.get(reqItem.variantId);
      if (!v) {
        hasStockIssues = true;
        items.push({
          variantId: reqItem.variantId,
          productId: '',
          productName: 'Mahsulot topilmadi',
          productSlug: '',
          imageUrl: null,
          size: '—',
          color: '—',
          sku: '—',
          quantity: reqItem.quantity,
          regularPrice: 0,
          unitPrice: 0,
          lineTotal: 0,
          availableStock: 0,
          stockIssue: 'UNAVAILABLE',
        });
        continue;
      }

      const p = v.product;
      const active = !v.isArchived && p.status === 'PUBLISHED' && p.category.isActive;
      const unitPrice = effectiveUnitPrice(p.price, p.discountPrice);
      const lineTotal = unitPrice * reqItem.quantity;

      let stockIssue: OrderQuoteItemDto['stockIssue'] = null;
      if (!active) {
        stockIssue = 'UNAVAILABLE';
        hasStockIssues = true;
      } else if (v.stock <= 0) {
        stockIssue = 'OUT_OF_STOCK';
        hasStockIssues = true;
      } else if (reqItem.quantity > v.stock) {
        stockIssue = 'INSUFFICIENT_STOCK';
        hasStockIssues = true;
      }

      if (active) {
        subtotal += lineTotal;
      }

      items.push({
        variantId: v.id,
        productId: p.id,
        productName: p.name,
        productSlug: p.slug,
        imageUrl: pickVariantImage(p.images, v.color),
        size: v.size,
        color: v.color,
        sku: v.sku,
        quantity: reqItem.quantity,
        regularPrice: p.price,
        unitPrice,
        lineTotal,
        availableStock: v.stock,
        stockIssue,
      });
    }

    const couponResult = input.couponCode
      ? await evaluateCoupon(tx, input.couponCode, subtotal, userId, false)
      : { couponId: null, applied: null, error: null };

    const discountAmount = couponResult.applied?.discountAmount ?? 0;
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const deliveryFee =
      items.length > 0 && subtotal > 0
        ? computeDeliveryFee(afterDiscount, config.deliveryFee, config.freeDeliveryThreshold)
        : 0;
    const total = afterDiscount + deliveryFee;

    return {
      items,
      subtotal,
      discountAmount,
      deliveryFee,
      freeDeliveryThreshold: config.freeDeliveryThreshold,
      total,
      coupon: couponResult.applied,
      couponError: couponResult.error,
      hasStockIssues,
    };
  });
}

export async function createOrder(
  userId: string,
  idempotencyKey: string,
  input: CreateOrderInput,
): Promise<{ order: OrderDetailDto; created: boolean }> {
  const cleanKey = idempotencyKey.trim();
  if (cleanKey.length < 8 || cleanKey.length > 128) {
    throw Errors.badRequest(
      'INVALID_IDEMPOTENCY_KEY',
      "Idempotency-Key sarlavhasi 8–128 ta belgidan iborat bo'lishi kerak",
    );
  }

  const requestHash = computeIdempotencyHash(input);
  const aggregated = aggregateItems(input.items);
  const variantIds = aggregated.map((i) => i.variantId);

  const loadExistingForKey = async () => {
    const existing = await prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: cleanKey } },
      include: orderDetailInclude,
    });
    if (!existing) return null;
    if (existing.idempotencyHash && existing.idempotencyHash !== requestHash) {
      throw Errors.conflict(
        'IDEMPOTENCY_KEY_REUSED',
        "Bu Idempotency-Key boshqa buyurtma ma'lumotlari bilan ishlatilgan",
      );
    }
    const config = await getStoreConfig(prisma);
    return { order: mapOrderDetail(existing, config.bankTransferDetails), created: false };
  };

  // Fast path: check existing idempotent order before opening write transaction.
  const preExisting = await loadExistingForKey();
  if (preExisting) return preExisting;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingInTx = await tx.order.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey: cleanKey } },
        include: orderDetailInclude,
      });
      if (existingInTx) {
        if (existingInTx.idempotencyHash && existingInTx.idempotencyHash !== requestHash) {
          throw Errors.conflict(
            'IDEMPOTENCY_KEY_REUSED',
            "Bu Idempotency-Key boshqa buyurtma ma'lumotlari bilan ishlatilgan",
          );
        }
        const cfg = await getStoreConfig(tx);
        return { order: mapOrderDetail(existingInTx, cfg.bankTransferDetails), created: false };
      }

      const config = await getStoreConfig(tx);
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: {
          product: {
            include: {
              category: { select: { isActive: true } },
              images: {
                orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
                select: { url: true, color: true, isMain: true },
              },
            },
          },
        },
      });
      const variantMap = new Map(variants.map((v) => [v.id, v]));

      // Validate product availability and compute live prices
      let subtotal = 0;
      const preparedItems: Array<{
        variantId: string;
        productId: string;
        productName: string;
        size: string;
        color: string;
        sku: string;
        imageUrl: string | null;
        unitPrice: number;
        regularPrice: number;
        quantity: number;
        lineTotal: number;
      }> = [];

      for (const reqItem of aggregated) {
        const v = variantMap.get(reqItem.variantId);
        if (
          !v ||
          v.isArchived ||
          v.product.status !== 'PUBLISHED' ||
          !v.product.category.isActive
        ) {
          throw Errors.conflict(
            'PRODUCT_UNAVAILABLE',
            "Savatdagi mahsulotlardan biri endi mavjud emas",
          );
        }
        const unitPrice = effectiveUnitPrice(v.product.price, v.product.discountPrice);
        const lineTotal = unitPrice * reqItem.quantity;
        subtotal += lineTotal;

        preparedItems.push({
          variantId: v.id,
          productId: v.product.id,
          productName: v.product.name,
          size: v.size,
          color: v.color,
          sku: v.sku,
          imageUrl: pickVariantImage(v.product.images, v.color),
          unitPrice,
          regularPrice: v.product.price,
          quantity: reqItem.quantity,
          lineTotal,
        });
      }

      // Lock and re-validate coupon inside the transaction
      const couponResult = input.couponCode
        ? await evaluateCoupon(tx, input.couponCode, subtotal, userId, true)
        : { couponId: null, applied: null, error: null };

      if (couponResult.error) {
        throw Errors.badRequest(couponResult.error.code, couponResult.error.message);
      }

      const discountAmount = couponResult.applied?.discountAmount ?? 0;
      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const deliveryFee = computeDeliveryFee(
        afterDiscount,
        config.deliveryFee,
        config.freeDeliveryThreshold,
      );
      const total = afterDiscount + deliveryFee;

      // Quote-to-order drift guard: expectedTotal is strictly for comparison, NEVER pricing!
      if (input.expectedTotal !== undefined && total !== input.expectedTotal) {
        throw new AppError(
          409,
          'TOTAL_CHANGED',
          "Buyurtma summasi o'zgardi. Yangilangan summani tekshirib qayta tasdiqlang.",
          [
            { field: 'expectedTotal', message: String(input.expectedTotal) },
            { field: 'currentTotal', message: String(total) },
            { field: 'subtotal', message: String(subtotal) },
            { field: 'discountAmount', message: String(discountAmount) },
            { field: 'deliveryFee', message: String(deliveryFee) },
          ],
        );
      }

      // Atomic conditional stock decrement in deterministic variantId order
      const stockAudit: Array<{
        variantId: string;
        quantity: number;
        previousStock: number;
        newStock: number;
      }> = [];

      for (const item of preparedItems) {
        const updated = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            isArchived: false,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new AppError(
            409,
            'OUT_OF_STOCK',
            `"${item.productName}" (${item.color} / ${item.size}) bo'yicha yetarli qoldiq yo'q`,
            [{ field: 'variantId', message: item.variantId }],
          );
        }

        const afterRow = await tx.productVariant.findUniqueOrThrow({
          where: { id: item.variantId },
          select: { stock: true },
        });
        stockAudit.push({
          variantId: item.variantId,
          quantity: item.quantity,
          previousStock: afterRow.stock + item.quantity,
          newStock: afterRow.stock,
        });
      }

      const seqRows = await tx.$queryRaw<Array<{ seq: bigint }>>`
        SELECT nextval('order_number_seq')::bigint AS seq
      `;
      const orderNumber = formatOrderNumber(seqRows[0]!.seq);

      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          userId,
          couponId: couponResult.couponId,
          couponCode: couponResult.applied?.code ?? null,
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          paymentMethod: input.paymentMethod,
          subtotal,
          discountAmount,
          deliveryFee,
          total,
          recipientName: input.recipientName,
          recipientPhone: input.recipientPhone,
          region: input.region,
          city: input.city,
          street: input.street,
          customerNote: input.customerNote ?? null,
          idempotencyKey: cleanKey,
          idempotencyHash: requestHash,
          items: {
            create: preparedItems,
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: 'PENDING',
              changedBy: userId,
              note: 'Buyurtma yaratildi',
            },
          },
        },
        include: orderDetailInclude,
      });

      await tx.stockMovement.createMany({
        data: stockAudit.map((s) => ({
          variantId: s.variantId,
          orderId: createdOrder.id,
          actorId: userId,
          type: 'ORDER_PLACED',
          quantityDelta: -s.quantity,
          previousStock: s.previousStock,
          newStock: s.newStock,
          note: `Buyurtma ${orderNumber}`,
        })),
      });

      if (couponResult.couponId) {
        await tx.couponUsage.create({
          data: {
            couponId: couponResult.couponId,
            userId,
            orderId: createdOrder.id,
          },
        });
      }

      if (input.clearCart) {
        const cart = await tx.cart.findUnique({ where: { userId }, select: { id: true } });
        if (cart) {
          await tx.cartItem.deleteMany({
            where: { cartId: cart.id, variantId: { in: variantIds } },
          });
        }
      }

      return { order: mapOrderDetail(createdOrder, config.bankTransferDetails), created: true };
    });

    return result;
  } catch (err) {
    // Handle concurrent double-click race on (user_id, idempotency_key)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const winner = await loadExistingForKey();
      if (winner) return winner;
    }
    throw err;
  }
}

export async function listUserOrders(
  userId: string,
  page: number,
  limit: number,
): Promise<{ items: OrderListItemDto[]; meta: { page: number; limit: number; total: number } }> {
  const skip = (page - 1) * limit;
  const where = { userId };

  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          select: { quantity: true, imageUrl: true },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    items: rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      total: o.total,
      itemsCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      previewImageUrl: o.items.find((i) => i.imageUrl)?.imageUrl ?? null,
      createdAt: o.createdAt.toISOString(),
    })),
    meta: { page, limit, total },
  };
}

export async function getUserOrderById(userId: string, orderId: string): Promise<OrderDetailDto> {
  const [order, config] = await Promise.all([
    prisma.order.findFirst({
      where: { id: orderId, userId },
      include: orderDetailInclude,
    }),
    getStoreConfig(prisma),
  ]);

  if (!order) {
    throw Errors.notFound('ORDER_NOT_FOUND', 'Buyurtma topilmadi');
  }

  return mapOrderDetail(order, config.bankTransferDetails);
}

export async function cancelUserOrder(
  userId: string,
  orderId: string,
  input: CancelOrderInput,
): Promise<OrderDetailDto> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, userId },
      include: { items: { orderBy: { variantId: 'asc' } } },
    });

    if (!order) {
      throw Errors.notFound('ORDER_NOT_FOUND', 'Buyurtma topilmadi');
    }

    if (order.status === 'CANCELLED') {
      throw Errors.conflict('ORDER_ALREADY_CANCELLED', 'Buyurtma allaqachon bekor qilingan');
    }

    if (order.status !== 'PENDING') {
      throw Errors.badRequest(
        'CANNOT_CANCEL_ORDER',
        'Faqat kutilayotgan (PENDING) buyurtmani bekor qilish mumkin',
      );
    }

    // Atomic guard ensures stock and coupon use are restored EXACTLY once even under concurrent cancels.
    const transitioned = await tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        status: 'PENDING',
        stockRestored: false,
      },
      data: {
        status: 'CANCELLED',
        stockRestored: true,
      },
    });

    if (transitioned.count !== 1) {
      throw Errors.conflict('ORDER_ALREADY_CANCELLED', 'Buyurtma allaqachon bekor qilingan');
    }

    const sortedItems = [...order.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
    for (const item of sortedItems) {
      const updatedVariant = await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
        select: { stock: true },
      });

      await tx.stockMovement.create({
        data: {
          variantId: item.variantId,
          orderId: order.id,
          actorId: userId,
          type: 'ORDER_CANCELLED',
          quantityDelta: item.quantity,
          previousStock: updatedVariant.stock - item.quantity,
          newStock: updatedVariant.stock,
          note: `Buyurtma ${order.orderNumber} bekor qilindi`,
        },
      });
    }

    // Release coupon usage exactly once
    await tx.couponUsage.updateMany({
      where: { orderId: order.id, releasedAt: null },
      data: { releasedAt: new Date() },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        changedBy: userId,
        note: input.reason ?? 'Mijoz tomonidan bekor qilindi',
      },
    });

    const [updatedOrder, config] = await Promise.all([
      tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: orderDetailInclude,
      }),
      getStoreConfig(tx),
    ]);

    return mapOrderDetail(updatedOrder, config.bankTransferDetails);
  });
}

export async function getReceiptSignatureForOrder(
  userId: string,
  orderId: string,
): Promise<ReceiptSignatureResponse> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: { id: true, paymentMethod: true, status: true, paymentStatus: true },
  });

  if (!order) {
    throw Errors.notFound('ORDER_NOT_FOUND', 'Buyurtma topilmadi');
  }

  if (order.paymentMethod !== 'BANK_TRANSFER') {
    throw Errors.badRequest(
      'RECEIPT_NOT_REQUIRED',
      "Faqat bank o'tkazmasi buyurtmalari uchun chek yuklanadi",
    );
  }

  if (!isReceiptUploadAllowed(order)) {
    throw Errors.badRequest(
      'RECEIPT_UPLOAD_NOT_ALLOWED',
      "Bekor qilingan yoki to'langan buyurtmaga chek yuklab bo'lmaydi",
    );
  }

  return createReceiptUploadSignature(order.id);
}

export async function attachOrderReceipt(
  userId: string,
  orderId: string,
  input: UploadReceiptInput,
): Promise<OrderDetailDto> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: { id: true, paymentMethod: true, status: true, paymentStatus: true },
  });

  if (!order) {
    throw Errors.notFound('ORDER_NOT_FOUND', 'Buyurtma topilmadi');
  }

  if (order.paymentMethod !== 'BANK_TRANSFER') {
    throw Errors.badRequest(
      'RECEIPT_NOT_REQUIRED',
      "Faqat bank o'tkazmasi buyurtmalari uchun chek yuklanadi",
    );
  }

  if (!isReceiptUploadAllowed(order)) {
    throw Errors.badRequest(
      'RECEIPT_UPLOAD_NOT_ALLOWED',
      "Bekor qilingan yoki to'langan buyurtmaga chek yuklab bo'lmaydi",
    );
  }

  const { normalizedPublicId, normalizedUrl } = assertReceiptBelongsToOrder(
    order.id,
    input.url,
    input.publicId,
  );

  const [updated, config] = await Promise.all([
    prisma.order.update({
      where: { id: order.id },
      data: {
        receiptUrl: normalizedUrl,
        receiptPublicId: normalizedPublicId,
        receiptNote: input.note ?? null,
        paymentStatus: 'AWAITING_CONFIRMATION',
      },
      include: orderDetailInclude,
    }),
    getStoreConfig(prisma),
  ]);

  return mapOrderDetail(updated, config.bankTransferDetails);
}

export async function viewOrderReceipt(
  requesterId: string,
  requesterRole: UserRole,
  orderId: string,
): Promise<ReceiptViewResponse> {
  const order = await prisma.order.findFirst({
    where: requesterRole === 'ADMIN' ? { id: orderId } : { id: orderId, userId: requesterId },
    select: { id: true, receiptUrl: true, receiptPublicId: true },
  });

  if (!order) {
    throw Errors.notFound('ORDER_NOT_FOUND', 'Buyurtma topilmadi');
  }

  if (!order.receiptPublicId || !order.receiptUrl) {
    throw Errors.notFound('RECEIPT_NOT_FOUND', "Bu buyurtmada yuklangan chek yo'q");
  }

  return buildPrivateReceiptView(order.receiptPublicId, order.receiptUrl);
}
