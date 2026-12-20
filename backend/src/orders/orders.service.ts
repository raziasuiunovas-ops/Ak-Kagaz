import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto';
import { WarehouseService } from '../warehouse/warehouse.service';
import { TelegramService } from '../notifications/telegram.service';

const analyticsSalesStatuses = ['CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'DELIVERED'] as const;
const analyticsOrderStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'] as const;

function bishkekDayKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly warehouseService: WarehouseService,
    private readonly telegram: TelegramService,
  ) {}

  async findPickupLocations() {
    return this.prisma.pickupLocation.findMany({ where: { isActive: true }, orderBy: [{ city: 'asc' }, { name: 'asc' }] });
  }

  async getAdminDashboard() {
    const saleStatuses = ['CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'DELIVERED'] as const;
    const weekStart = new Date();
    weekStart.setUTCHours(0, 0, 0, 0);
    weekStart.setUTCDate(weekStart.getUTCDate() - 6);

    const [totalOrders, saleOrders, revenue, customers, recentOrders, weekOrders, stockRows] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: { in: [...saleStatuses] } } }),
      this.prisma.order.aggregate({
        where: { status: { in: [...saleStatuses] }, currency: 'KGS' },
        _sum: { total: true },
      }),
      this.prisma.user.count({
        where: { orders: { some: { status: { in: [...saleStatuses] } } } },
      }),
      this.prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          currency: true,
          createdAt: true,
          user: {
            select: {
              email: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.order.findMany({
        where: { createdAt: { gte: weekStart }, status: { in: [...saleStatuses] }, currency: 'KGS' },
        select: { createdAt: true, total: true },
      }),
      this.prisma.stock.findMany({
        where: {
          warehouse: { isActive: true },
          product: { status: 'ACTIVE' },
        },
        select: {
          productId: true,
          quantity: true,
          reserved: true,
          minQuantity: true,
          product: {
            select: {
              slug: true,
              thumbnailUrl: true,
              translations: { where: { locale: 'ru' }, select: { name: true }, take: 1 },
            },
          },
        },
      }),
    ]);

    const dailySales = new Map<string, { orders: number; revenue: number }>();
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date(weekStart);
      date.setUTCDate(date.getUTCDate() + offset);
      dailySales.set(date.toISOString().slice(0, 10), { orders: 0, revenue: 0 });
    }
    for (const order of weekOrders) {
      const day = dailySales.get(order.createdAt.toISOString().slice(0, 10));
      if (!day) continue;
      day.orders += 1;
      day.revenue += Number(order.total);
    }

    const stockByProduct = new Map<string, {
      name: string;
      slug: string;
      thumbnailUrl: string | null;
      available: number;
      minimum: number;
    }>();
    for (const row of stockRows) {
      const product = stockByProduct.get(row.productId) ?? {
        name: row.product.translations[0]?.name ?? row.product.slug,
        slug: row.product.slug,
        thumbnailUrl: row.product.thumbnailUrl,
        available: 0,
        minimum: 0,
      };
      product.available += Math.max(0, row.quantity - row.reserved);
      product.minimum += row.minQuantity;
      stockByProduct.set(row.productId, product);
    }

    return {
      overview: {
        totalOrders,
        saleOrders,
        revenue: Number(revenue._sum.total ?? 0),
        currency: 'KGS',
        customers,
      },
      salesByDay: Array.from(dailySales, ([date, values]) => ({ date, ...values })),
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        total: Number(order.total),
        currency: order.currency,
        createdAt: order.createdAt,
        itemCount: order._count.items,
        customerName: [order.user.profile?.firstName, order.user.profile?.lastName].filter(Boolean).join(' ') || order.user.email,
      })),
      lowStockProducts: Array.from(stockByProduct.values())
        .filter((product) => product.minimum > 0 && product.available <= product.minimum)
        .sort((a, b) => a.available - b.available)
        .slice(0, 8),
    };
  }

  async getAdminAnalytics(requestedDays = 30) {
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
    const todayKey = bishkekDayKey(new Date());
    const todayStart = new Date(`${todayKey}T00:00:00+06:00`);
    const currentStart = new Date(todayStart);
    currentStart.setUTCDate(currentStart.getUTCDate() - days + 1);
    const rangeEnd = new Date(todayStart);
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1);
    const previousStart = new Date(currentStart);
    previousStart.setUTCDate(previousStart.getUTCDate() - days);
    const currentRange = { gte: currentStart, lt: rangeEnd };
    const previousRange = { gte: previousStart, lt: currentStart };

    const [orderRows, statusRows, newCustomers, totalProductViews, recentViewers, topItems] = await Promise.all([
      this.prisma.order.findMany({
        where: { createdAt: { gte: previousStart, lt: rangeEnd } },
        select: { userId: true, status: true, total: true, currency: true, createdAt: true, fulfillmentType: true },
      }),
      this.prisma.order.groupBy({
        by: ['status'], where: { createdAt: currentRange }, _count: { _all: true },
      }),
      this.prisma.user.count({
        where: {
          createdAt: currentRange,
          userRoles: { some: { role: { name: 'CUSTOMER' } } },
        },
      }),
      this.prisma.productView.aggregate({ _sum: { viewCount: true } }),
      this.prisma.productView.groupBy({
        by: ['userId', 'sessionId'],
        where: { lastViewedAt: currentRange },
      }),
      this.prisma.orderItem.findMany({
        where: {
          order: { createdAt: currentRange, status: { in: [...analyticsSalesStatuses] }, currency: 'KGS' },
        },
        select: {
          productId: true,
          quantity: true,
          subtotal: true,
          product: {
            select: {
              sku: true,
              thumbnailUrl: true,
              translations: { where: { locale: 'ru' }, select: { name: true }, take: 1 },
            },
          },
        },
      }),
    ]);

    const collectMetrics = (start: Date, end: Date) => {
      const periodOrders = orderRows.filter((order) => order.createdAt >= start && order.createdAt < end);
      const salesOrders = periodOrders.filter((order) =>
        analyticsSalesStatuses.includes(order.status as (typeof analyticsSalesStatuses)[number]) && order.currency === 'KGS',
      );
      const revenue = salesOrders.reduce((sum, order) => sum + Number(order.total), 0);
      return {
        orders: periodOrders.length,
        salesOrders: salesOrders.length,
        revenue: Math.round(revenue * 100) / 100,
        averageCheck: salesOrders.length ? Math.round((revenue / salesOrders.length) * 100) / 100 : 0,
        completedOrders: periodOrders.filter((order) => order.status === 'DELIVERED').length,
        buyers: new Set(salesOrders.map((order) => order.userId)).size,
      };
    };

    const current = collectMetrics(currentStart, rangeEnd);
    const previous = collectMetrics(previousStart, currentStart);
    const salesTrend = new Map<string, { orders: number; revenue: number }>();
    for (let offset = 0; offset < days; offset += 1) {
      const day = new Date(currentStart);
      day.setUTCDate(day.getUTCDate() + offset);
      salesTrend.set(bishkekDayKey(day), { orders: 0, revenue: 0 });
    }
    for (const order of orderRows) {
      if (order.createdAt < currentStart || order.createdAt >= rangeEnd || order.currency !== 'KGS') continue;
      if (!analyticsSalesStatuses.includes(order.status as (typeof analyticsSalesStatuses)[number])) continue;
      const day = salesTrend.get(bishkekDayKey(order.createdAt));
      if (!day) continue;
      day.orders += 1;
      day.revenue = Math.round((day.revenue + Number(order.total)) * 100) / 100;
    }

    const statusCounts = new Map(statusRows.map((row) => [row.status, row._count._all]));
    const viewers = new Set(
      recentViewers.map((viewer) => viewer.userId ? `user:${viewer.userId}` : viewer.sessionId ? `session:${viewer.sessionId}` : null)
        .filter((viewer): viewer is string => viewer !== null),
    );
    const productTotals = new Map<string, {
      productId: string; sku: string; name: string; thumbnailUrl: string | null; quantity: number; revenue: number;
    }>();
    for (const item of topItems) {
      const product = productTotals.get(item.productId) ?? {
        productId: item.productId,
        sku: item.product.sku,
        name: item.product.translations[0]?.name ?? item.product.sku,
        thumbnailUrl: item.product.thumbnailUrl,
        quantity: 0,
        revenue: 0,
      };
      product.quantity += item.quantity;
      product.revenue = Math.round((product.revenue + Number(item.subtotal)) * 100) / 100;
      productTotals.set(item.productId, product);
    }

    const googleMeasurementIdConfigured = Boolean(process.env.VITE_GOOGLE_ANALYTICS_ID);
    const googleReportsConfigured = Boolean(
      process.env.GA4_PROPERTY_ID && (process.env.GA4_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS),
    );

    return {
      periodDays: days,
      range: { from: bishkekDayKey(currentStart), to: todayKey },
      generatedAt: new Date().toISOString(),
      metrics: {
        revenue: { current: current.revenue, previous: previous.revenue, changePercent: percentChange(current.revenue, previous.revenue) },
        orders: { current: current.orders, previous: previous.orders, changePercent: percentChange(current.orders, previous.orders) },
        salesOrders: {
          current: current.salesOrders,
          previous: previous.salesOrders,
          changePercent: percentChange(current.salesOrders, previous.salesOrders),
        },
        averageCheck: current.averageCheck,
        completedOrders: current.completedOrders,
        buyers: current.buyers,
        newCustomers,
        productCardViewers: viewers.size,
        productViewsAllTime: totalProductViews._sum.viewCount ?? 0,
      },
      salesTrend: Array.from(salesTrend, ([date, values]) => ({ date, ...values })),
      orderStatuses: analyticsOrderStatuses.map((status) => ({ status, count: statusCounts.get(status) ?? 0 })),
      fulfillment: [
        { type: 'DELIVERY', count: orderRows.filter((order) => order.createdAt >= currentStart && order.createdAt < rangeEnd && order.fulfillmentType === 'DELIVERY').length },
        { type: 'PICKUP', count: orderRows.filter((order) => order.createdAt >= currentStart && order.createdAt < rangeEnd && order.fulfillmentType === 'PICKUP').length },
      ],
      topProducts: Array.from(productTotals.values()).sort((left, right) => right.quantity - left.quantity).slice(0, 10),
      googleAnalytics: {
        measurementIdConfigured: googleMeasurementIdConfigured,
        reportsApiConfigured: googleReportsConfigured,
      },
    };
  }

  async getAdminOrderSummary() {
    const rows = await this.prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const counts = rows.reduce<Record<string, number>>((summary, row) => {
      summary[row.status] = row._count._all;
      return summary;
    }, {});
    const processingStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED'] as const;

    return {
      total: rows.reduce((sum, row) => sum + row._count._all, 0),
      processing: processingStatuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0),
      completed: counts.DELIVERED ?? 0,
      cancelled: counts.CANCELLED ?? 0,
    };
  }

  async create(dto: CreateOrderDto, userId: string) {
    const createdOrder = await this.prisma.$transaction(async (tx: any) => {
      // Get active cart with lock (use findFirst with status check inside transaction)
      const cart = await tx.cart.findFirst({
        where: { userId, status: 'ACTIVE' },
        include: {
          items: {
            include: {
              product: {
                include: {
                  prices: {
                    where: {
                      isActive: true,
                      isEstimate: false,
                      effectiveFrom: { lte: new Date() },
                      OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: new Date() } }],
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      // Double-check cart wasn't already converted (race condition protection)
      if (cart.status !== 'ACTIVE') {
        throw new BadRequestException('Cart has already been converted to an order');
      }

      const needsPriceApproval = cart.items.some((item: any) =>
        !item.product.prices.some((price: any) => Number(price.sellingPrice) === Number(item.price)),
      );
      if (needsPriceApproval) {
        throw new BadRequestException('One or more estimated prices must be approved before checkout');
      }

      // Validate fulfillment type requirements
      if (dto.fulfillmentType === 'DELIVERY' && !dto.deliveryAddressId) {
        throw new BadRequestException('Delivery address required for delivery orders');
      }
      if (dto.fulfillmentType === 'PICKUP' && !dto.pickupLocationId) {
        throw new BadRequestException('Pickup location required for pickup orders');
      }

      // Calculate minimum order (400 KGS)
      const subtotal = cart.items.reduce((sum: number, item: any) => sum + Number(item.subtotal), 0);
      if (subtotal < 400) {
        throw new BadRequestException('Minimum order amount is 400 KGS');
      }

      let deliveryZoneId: string | undefined;
      let deliveryFee = 0;
      if (dto.fulfillmentType === 'DELIVERY') {
        const address = await tx.userAddress.findFirst({
          where: { id: dto.deliveryAddressId, userId, archivedAt: null },
        });

        if (!address || address.country !== 'KG') {
          throw new BadRequestException('A valid Kyrgyzstan delivery address is required');
        }

        const deliveryZones = await tx.deliveryZone.findMany({
          where: { isActive: true },
          select: { id: true, city: true, region: true, baseFee: true, freeDeliveryThreshold: true },
        });
        const normalizeLocation = (value: string | null | undefined) =>
          value?.trim().normalize('NFKC').toLocaleLowerCase() ?? '';
        const city = normalizeLocation(address.city);
        const region = normalizeLocation(address.region);
        const matchingZones = deliveryZones
          .filter((zone: any) => normalizeLocation(zone.city) === city)
          .filter((zone: any) => !zone.region || normalizeLocation(zone.region) === region)
          .sort((left: any, right: any) => Number(Boolean(right.region)) - Number(Boolean(left.region)));
        const deliveryZone = matchingZones[0];

        if (!deliveryZone) {
          throw new BadRequestException(
            'Delivery price is not configured for this destination. Contact the store to confirm the fee before placing the order.',
          );
        }

        deliveryZoneId = deliveryZone.id;
        deliveryFee = deliveryZone.freeDeliveryThreshold != null &&
          subtotal >= Number(deliveryZone.freeDeliveryThreshold)
          ? 0
          : Number(deliveryZone.baseFee);
      }

      // Check stock availability BEFORE creating order
      const stockItems = cart.items.map((item: any) => ({
        productId: item.productId,
        quantity: item.quantity,
      }));

      const insufficientStock = await this.warehouseService.checkAvailability(stockItems, tx);
      if (insufficientStock.length > 0) {
        const details = insufficientStock
          .map((s) => `Product ${s.productId}: requested ${s.requested}, available ${s.available}`)
          .join('; ');
        throw new BadRequestException(`Insufficient stock: ${details}`);
      }

      const total = subtotal + deliveryFee;

      const contactNotes = [
        [dto.firstName, dto.lastName].filter(Boolean).join(' ').trim(),
        dto.phone?.trim(),
      ].filter(Boolean);
      const notes = [
        contactNotes.length ? `Покупатель: ${contactNotes[0]}${contactNotes[1] ? ` · ${contactNotes[1]}` : ''}` : undefined,
        dto.comment?.trim() ? `Комментарий: ${dto.comment.trim()}` : undefined,
        dto.notes?.trim(),
      ].filter(Boolean).join('\n') || undefined;

      // Allocate a concurrency-safe sequence for the current Bishkek calendar day.
      const orderDateKey = bishkekDayKey(new Date());
      const [orderYear, orderMonth, orderDay] = orderDateKey.split('-');
      const orderDate = new Date(`${orderDateKey}T00:00:00.000Z`);
      const sequenceRows = await tx.$queryRaw<Array<{ lastSequence: number }>>`
        INSERT INTO "order_daily_sequences" ("orderDate", "lastSequence")
        VALUES (${orderDate}::date, 1)
        ON CONFLICT ("orderDate") DO UPDATE
        SET "lastSequence" = "order_daily_sequences"."lastSequence" + 1
        RETURNING "lastSequence"
      `;
      const dailySequence = Number(sequenceRows[0]?.lastSequence);
      if (!Number.isInteger(dailySequence) || dailySequence < 1) {
        throw new Error('Could not allocate a daily order number');
      }
      const sequenceText = String(dailySequence).padStart(5, '0');
      const orderNumber = `${orderDay}.${orderMonth}-${sequenceText}`;
      const orderReference = `${orderYear}${orderMonth}${orderDay}-${sequenceText}`;

      // Mark cart as converted FIRST (prevents race condition)
      await tx.cart.update({ 
        where: { id: cart.id }, 
        data: { status: 'CONVERTED', convertedAt: new Date() } 
      });

      // Create order
      const order = await tx.order.create({
        data: {
          orderNumber,
          orderReference,
          orderDate,
          dailySequence,
          userId,
          status: 'PENDING',
          fulfillmentType: dto.fulfillmentType,
          deliveryAddressId: dto.deliveryAddressId,
          billingAddressId: dto.billingAddressId || dto.deliveryAddressId,
          pickupLocationId: dto.pickupLocationId,
          subtotal,
          deliveryFee,
          total,
          notes,
        },
      });

      if (deliveryZoneId) {
        await tx.delivery.create({
          data: { orderId: order.id, zoneId: deliveryZoneId, status: 'PENDING' },
        });
      }

      // Reserve stock for order (CRITICAL: within same transaction)
      let reservations: Awaited<ReturnType<WarehouseService['reserveStockForOrder']>>;
      try {
        reservations = await this.warehouseService.reserveStockForOrder(order.id, stockItems, tx);
      } catch (error) {
        console.error('❌ Stock reservation failed:', error);
        throw error;
      }

      await tx.orderItem.createMany({
        data: cart.items.map((item: any) => {
          const allocated = reservations.filter((row) => row.productId === item.productId);
          const quantity = allocated.reduce((sum, row) => sum + row.quantity, 0);
          const known = quantity === item.quantity && allocated.every((row) => row.unitCost !== null);
          const unitCost = known ? Math.round(allocated.reduce((sum, row) => sum + row.quantity * (row.unitCost ?? 0), 0) / quantity * 10000) / 10000 : null;
          return { orderId: order.id, productId: item.productId, quantity: item.quantity, unitPrice: item.price, subtotal: item.subtotal, unitCost };
        }),
      });

      // Create status history
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: 'PENDING', notes: 'Order created', createdBy: userId },
      });

      return tx.order.findUnique({
        where: { id: order.id },
        include: {
          items: { include: { product: { include: { translations: true } } } },
          deliveryAddress: true,
          billingAddress: true,
          pickupLocation: true,
          delivery: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });
    });

    // Отправляем уведомление в Telegram для заказов без онлайн оплаты (оплата при получении)
    // Заказы с онлайн оплатой отправят уведомление после успешной оплаты
    this.sendOrderTelegramNotification(createdOrder).catch((error) => {
      // Не бросаем ошибку, чтобы не сломать создание заказа
      console.error('Failed to send Telegram notification:', error);
    });

    return createdOrder;
  }

  async findAll(page = 1, limit = 20, userId?: string, status?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (userId) where.userId = userId;
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          items: { include: { product: { include: { translations: true } } } },
          user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
          deliveryAddress: true,
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data: orders, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { product: { include: { translations: true } } } },
        user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
        deliveryAddress: true,
        billingAddress: true,
        pickupLocation: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        payments: true,
        delivery: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto, userId: string) {
    return this.prisma.$transaction(async (tx: any) => {
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw new NotFoundException('Order not found');
      if (order.status === dto.status) return tx.order.findUnique({ where: { id }, include: { items: { include: { product: { include: { translations: true } } } }, statusHistory: true } });
      if (['CANCELLED', 'REFUNDED'].includes(order.status) || (order.status === 'DELIVERED' && dto.status !== 'REFUNDED')) {
        throw new BadRequestException('Завершённый заказ нельзя перевести в этот статус.');
      }
      if (['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(dto.status)) {
        const reservations = await tx.stockReservation.findMany({ where: { orderId: id, status: 'ACTIVE' }, include: { stock: true } });
        for (const reservation of reservations) {
          const stock = reservation.stock;
          if (stock.reserved < reservation.quantity || (dto.status === 'DELIVERED' && stock.quantity < reservation.quantity)) {
            throw new BadRequestException('Остаток заказа требует сверки.');
          }
          const delivered = dto.status === 'DELIVERED';
          const quantity = stock.quantity - (delivered ? reservation.quantity : 0);
          const reserved = stock.reserved - reservation.quantity;
          const changed = await tx.stock.updateMany({
            where: { id: stock.id, quantity: stock.quantity, reserved: stock.reserved },
            data: { quantity, reserved, available: Math.max(0, quantity - reserved) },
          });
          if (!changed.count) throw new BadRequestException('Остаток изменился. Повторите действие.');
          await tx.stockReservation.update({ where: { id: reservation.id }, data: delivered
            ? { status: 'COMPLETED', completedAt: new Date() } : { status: 'CANCELLED', cancelledAt: new Date() } });
          await tx.stockMovement.create({ data: { stockId: stock.id, warehouseId: stock.warehouseId,
            type: delivered ? 'SALE' : 'RELEASE', quantity: reservation.quantity, reference: order.orderNumber, createdBy: userId } });
        }
      }
      const updated = await tx.order.update({
        where: { id },
        data: { status: dto.status, ...(dto.status === 'CANCELLED' && { cancelledAt: new Date(), cancelReason: dto.notes }) },
        include: {
          items: { include: { product: { include: { translations: true } } } },
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });

      await tx.orderStatusHistory.create({
        data: { orderId: id, status: dto.status, notes: dto.notes, createdBy: userId },
      });

      return updated;
    });
  }

  async cancel(id: string, reason: string, userId: string) {
    return this.updateStatus(id, { status: 'CANCELLED', notes: reason }, userId);
  }

  /**
   * Отправка уведомления о заказе в Telegram
   */
  private async sendOrderTelegramNotification(order: any): Promise<void> {
    try {
      // Извлекаем имя и телефон из notes
      const notesLines = order.notes?.split('\n') || [];
      const customerLine = notesLines.find((line: string) => line.startsWith('Покупатель:'));
      const commentLine = notesLines.find((line: string) => line.startsWith('Комментарий:'));
      
      let customerName = 'Не указано';
      let customerPhone = 'Не указан';
      
      if (customerLine) {
        const customerData = customerLine.replace('Покупатель:', '').trim();
        const parts = customerData.split('·').map((p: string) => p.trim());
        customerName = parts[0] || 'Не указано';
        customerPhone = parts[1] || 'Не указан';
      }

      const items = order.items.map((item: any) => ({
        name: item.product?.translations?.[0]?.name || `Товар ${item.productId}`,
        quantity: item.quantity,
        price: Number(item.subtotal),
      }));

      const deliveryAddress = order.deliveryAddress
        ? `${order.deliveryAddress.addressLine1}, ${order.deliveryAddress.city}${order.deliveryAddress.region ? `, ${order.deliveryAddress.region}` : ''}`
        : undefined;

      const pickupLocation = order.pickupLocation
        ? `${order.pickupLocation.name} (${order.pickupLocation.address}, ${order.pickupLocation.city})`
        : undefined;

      const comment = commentLine?.replace('Комментарий:', '').trim();

      await this.telegram.sendOrderNotification({
        orderNumber: order.orderNumber,
        customerName,
        customerPhone,
        fulfillmentType: order.fulfillmentType,
        deliveryAddress,
        pickupLocation,
        items,
        subtotal: Number(order.subtotal),
        deliveryFee: Number(order.deliveryFee),
        total: Number(order.total),
        paymentStatus: 'PENDING', // При создании заказа статус всегда PENDING
        comment,
      });

      console.log(`Telegram notification sent for order ${order.orderNumber}`);
    } catch (error) {
      console.error(`Failed to send Telegram notification for order ${order.id}`, error);
      // Не бросаем ошибку дальше
    }
  }
}
