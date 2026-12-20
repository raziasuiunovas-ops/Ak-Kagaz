import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { StockAdjustmentDto } from './dto';

@Injectable()
export class WarehouseService {
  constructor(private readonly prisma: PrismaService) {}

  async getAdminInventory(params: { page: number; pageSize: number; search?: string }) {
    const { page, pageSize, search } = params;
    const normalizedSearch = search?.trim();
    const where: any = {
      status: 'ACTIVE',
      ...(normalizedSearch
        ? {
            OR: [
              { sku: { contains: normalizedSearch, mode: 'insensitive' } },
              { slug: { contains: normalizedSearch, mode: 'insensitive' } },
              { translations: { some: { locale: 'ru', name: { contains: normalizedSearch, mode: 'insensitive' } } } },
              { translations: { some: { locale: 'ky', name: { contains: normalizedSearch, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    const [products, total, allActiveProducts, warehouses] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { sku: 'asc' },
        select: {
          id: true,
          sku: true,
          slug: true,
          thumbnailUrl: true,
          translations: { where: { locale: { in: ['ru', 'ky'] } }, select: { locale: true, name: true } },
          stocks: {
            where: { warehouse: { isActive: true } },
            select: { warehouseId: true, quantity: true, reserved: true, minQuantity: true, warehouse: { select: { name: true } } },
          },
          supplierOffers: {
            where: { isActive: true, supplier: { status: 'ACTIVE' } },
            select: {
              id: true,
              supplierId: true,
              supplierSku: true,
              warehouseLocation: true,
              availableQuantity: true,
              purchasePrice: true,
              currency: true,
              minOrderQuantity: true,
              leadTimeDays: true,
              lastVerifiedAt: true,
              supplier: { select: { name: true } },
            },
          },
        },
      }),
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where: { status: 'ACTIVE' },
        select: {
          id: true,
          stocks: {
            where: { warehouse: { isActive: true } },
            select: { warehouseId: true, quantity: true, reserved: true, minQuantity: true, warehouse: { select: { name: true } } },
          },
        },
      }),
      this.prisma.warehouse.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const mapInventory = (product: any) => {
      const quantity = product.stocks.reduce((sum: number, stock: any) => sum + stock.quantity, 0);
      const reserved = product.stocks.reduce((sum: number, stock: any) => sum + stock.reserved, 0);
      const available = Math.max(0, quantity - reserved);
      const minQuantity = product.stocks.reduce((sum: number, stock: any) => sum + stock.minQuantity, 0);
      const name = product.translations?.find((translation: any) => translation.locale === 'ru')?.name
        ?? product.translations?.[0]?.name
        ?? product.slug;

      return {
        id: product.id,
        sku: product.sku,
        slug: product.slug,
        name,
        thumbnailUrl: product.thumbnailUrl,
        quantity,
        reserved,
        available,
        minQuantity,
        warehouseNames: [...new Set(product.stocks.map((stock: any) => stock.warehouse?.name).filter(Boolean))],
        stockLocations: product.stocks.map((stock: any) => ({
          warehouseId: stock.warehouseId,
          warehouseName: stock.warehouse?.name ?? '',
          quantity: stock.quantity,
          reserved: stock.reserved,
          available: Math.max(0, stock.quantity - stock.reserved),
        })),
        supplierOffers: (product.supplierOffers ?? []).map((offer: any) => ({
          id: offer.id,
          supplierId: offer.supplierId,
          supplierName: offer.supplier.name,
          supplierSku: offer.supplierSku,
          warehouseLocation: offer.warehouseLocation,
          availableQuantity: offer.availableQuantity,
          purchasePrice: Number(offer.purchasePrice),
          currency: offer.currency,
          minOrderQuantity: offer.minOrderQuantity,
          leadTimeDays: offer.leadTimeDays,
          lastVerifiedAt: offer.lastVerifiedAt,
        })),
        availabilityStatus: available <= 0 ? 'OUT_OF_STOCK' : available <= minQuantity ? 'LOW_STOCK' : 'IN_STOCK',
      };
    };

    const inventory = products.map(mapInventory);
    const summaryRows = allActiveProducts.map(mapInventory);

    return {
      data: inventory,
      warehouses,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
      summary: {
        totalProducts: summaryRows.length,
        inStock: summaryRows.filter((product) => product.available > 0 && product.available > product.minQuantity).length,
        lowStock: summaryRows.filter((product) => product.available > 0 && product.available <= product.minQuantity).length,
        outOfStock: summaryRows.filter((product) => product.available <= 0).length,
        totalQuantity: summaryRows.reduce((sum, product) => sum + product.quantity, 0),
        reservedQuantity: summaryRows.reduce((sum, product) => sum + product.reserved, 0),
        availableQuantity: summaryRows.reduce((sum, product) => sum + product.available, 0),
      },
    };
  }

  async getStock(productId: string, warehouseId?: string) {
    const where: any = { productId };
    if (warehouseId) where.warehouseId = warehouseId;
    return this.prisma.stock.findMany({ where, include: { warehouse: true, product: { include: { translations: true } } } });
  }

  async adjustStock(dto: StockAdjustmentDto, userId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Product not found');
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    return this.prisma.$transaction(async (tx: any) => {
      let stock = await tx.stock.findUnique({ where: { productId_warehouseId: { productId: dto.productId, warehouseId: dto.warehouseId } } });
      if (!stock) {
        stock = await tx.stock.create({ data: { productId: dto.productId, warehouseId: dto.warehouseId, quantity: 0, reserved: 0, available: 0 } });
      }

      const availableToSell = stock.quantity - stock.reserved;
      if (dto.type === 'SALE' && dto.quantity > availableToSell) {
        throw new BadRequestException(`Cannot remove ${dto.quantity} units; only ${Math.max(availableToSell, 0)} are available`);
      }

      const newQuantity = dto.type === 'SALE' ? stock.quantity - dto.quantity : stock.quantity + dto.quantity;
      await tx.stock.update({
        where: { id: stock.id },
        data: { quantity: newQuantity, available: newQuantity - stock.reserved, ...(dto.type === 'SALE' ? {} : { averageUnitCost: null }) },
      });
      await tx.stockMovement.create({
        data: {
          stockId: stock.id,
          warehouseId: dto.warehouseId,
          type: dto.type,
          quantity: dto.quantity,
          notes: dto.reason,
          createdBy: userId,
        },
      });
      
      return tx.stock.findUnique({ where: { id: stock.id }, include: { warehouse: true, product: { include: { translations: true } } } });
    });
  }

  /**
   * Check if products are available in stock across all warehouses
   * Returns insufficient stock items if any
   */
  async checkAvailability(
    items: Array<{ productId: string; quantity: number }>,
    tx?: any,
  ) {
    const insufficientStock: Array<{ productId: string; requested: number; available: number }> = [];
    const prisma = tx || this.prisma;

    for (const item of items) {
      // Sum available quantity across all warehouses
      const stocks = await prisma.stock.findMany({
        where: { productId: item.productId },
        select: { quantity: true, reserved: true },
      });

      const totalAvailable = stocks.reduce((sum: number, stock: any) => sum + (stock.quantity - stock.reserved), 0);

      if (totalAvailable < item.quantity) {
        insufficientStock.push({
          productId: item.productId,
          requested: item.quantity,
          available: totalAvailable,
        });
      }
    }

    return insufficientStock;
  }

  /**
   * Reserve stock for an order (within transaction)
   * Uses FIFO: reserves from warehouses with most available stock first
   */
  async reserveStockForOrder(
    orderId: string,
    items: Array<{ productId: string; quantity: number }>,
    tx: any,
  ) {
    const reservations: Array<{ stockId: string; productId: string; quantity: number; unitCost: number | null }> = [];

    for (const item of items) {
      let remainingQuantity = item.quantity;

      // Get stocks ordered by available quantity (FIFO)
      const stocks = await tx.stock.findMany({
        where: { productId: item.productId },
        orderBy: { quantity: 'desc' },
      });

      for (const stock of stocks) {
        if (remainingQuantity <= 0) break;

        const available = stock.quantity - stock.reserved;
        if (available <= 0) continue;

        const toReserve = Math.min(available, remainingQuantity);

        // Update stock reserved amount
        await tx.stock.update({
          where: { id: stock.id },
          data: { reserved: { increment: toReserve }, available: { decrement: toReserve } },
        });

        // Create reservation record
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 24); // 24 hours expiry

        await tx.stockReservation.create({
          data: {
            stockId: stock.id,
            orderId,
            quantity: toReserve,
            status: 'ACTIVE',
            expiresAt,
          },
        });

        reservations.push({ stockId: stock.id, productId: item.productId, quantity: toReserve, unitCost: stock.averageUnitCost == null ? null : Number(stock.averageUnitCost) });
        remainingQuantity -= toReserve;
      }

      if (remainingQuantity > 0) {
        throw new BadRequestException(
          `Insufficient stock for product ${item.productId}. Missing: ${remainingQuantity} units`,
        );
      }
    }

    return reservations;
  }
}
