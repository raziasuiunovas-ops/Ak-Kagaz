import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../common/services/prisma.service';
import {
  CreateSupplierDto,
  CreateSupplierOfferDto,
  CreateSupplierReceiptDto,
  UpdateSupplierDto,
  UpdateSupplierOfferDto,
  UpdateSupplierStatusDto,
} from './dto/supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async listSuppliers() {
    return this.prisma.supplier.findMany({
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { offers: true, receipts: true } },
      },
    });
  }

  async createSupplier(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({
      data: { ...dto, status: 'DRAFT' },
      include: { _count: { select: { offers: true, receipts: true } } },
    });
  }

  async updateSupplier(supplierId: string, dto: UpdateSupplierDto) {
    await this.requireSupplier(supplierId);
    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: dto,
    });
  }

  async setSupplierStatus(supplierId: string, dto: UpdateSupplierStatusDto, userId: string) {
    await this.requireSupplier(supplierId);
    const approved = dto.status === 'ACTIVE';
    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: {
        status: dto.status,
        approvedAt: approved ? new Date() : null,
        approvedBy: approved ? userId : null,
      },
    });
  }

  async searchProducts(search?: string) {
    const normalizedSearch = search?.trim();
    const products = await this.prisma.product.findMany({
      where: normalizedSearch
        ? {
            OR: [
              { sku: { contains: normalizedSearch, mode: 'insensitive' } },
              { slug: { contains: normalizedSearch, mode: 'insensitive' } },
              { translations: { some: { name: { contains: normalizedSearch, mode: 'insensitive' } } } },
            ],
          }
        : {},
      take: 60,
      orderBy: [{ status: 'asc' }, { sku: 'asc' }],
      select: {
        id: true,
        sku: true,
        slug: true,
        status: true,
        thumbnailUrl: true,
        translations: {
          where: { locale: { in: ['ru', 'ky'] } },
          select: { locale: true, name: true },
        },
      },
    });
    return { data: products };
  }

  async listOffers(supplierId: string) {
    await this.requireSupplier(supplierId);
    return this.prisma.supplierOffer.findMany({
      where: { supplierId },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            slug: true,
            status: true,
            thumbnailUrl: true,
            translations: {
              where: { locale: { in: ['ru', 'ky'] } },
              select: { locale: true, name: true },
            },
          },
        },
      },
    });
  }

  async saveOffer(supplierId: string, dto: CreateSupplierOfferDto) {
    const [offer] = await this.saveOffers(supplierId, [dto]);
    return offer;
  }

  async saveOffers(supplierId: string, dtos: CreateSupplierOfferDto[]) {
    const supplier = await this.requireSupplier(supplierId);
    if (supplier.status === 'INACTIVE') {
      throw new BadRequestException('Сначала включите поставщика, чтобы редактировать его предложения.');
    }
    const productIds = [...new Set(dtos.map((dto) => dto.productId))];
    if (productIds.length !== dtos.length) throw new BadRequestException('Один товар указан несколько раз.');
    const products = await this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
    if (products.length !== productIds.length) throw new NotFoundException('Один из товаров не найден.');
    const existing = await this.prisma.supplierOffer.findFirst({
      where: { supplierId, productId: { in: productIds } },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Один из товаров уже добавлен поставщику. Измените существующее предложение.');

    return this.prisma.$transaction(dtos.map((dto) => this.prisma.supplierOffer.create({
        data: {
          ...dto,
          supplierId,
          availableQuantity: dto.availableQuantity ?? null,
          currency: dto.currency ?? 'KGS',
        },
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              translations: { where: { locale: 'ru' }, select: { name: true } },
            },
          },
        },
      })));
  }

  async updateOffer(offerId: string, dto: UpdateSupplierOfferDto) {
    const offer = await this.prisma.supplierOffer.findUnique({ where: { id: offerId } });
    if (!offer) throw new NotFoundException('Предложение поставщика не найдено.');
    if (offer.isActive && dto.isActive === false) {
      const pendingReceipts = await this.prisma.stockReceiptItem.count({
        where: { supplierOfferId: offerId, receipt: { status: 'PENDING' } },
      });
      if (pendingReceipts) throw new BadRequestException('Нельзя отключить предложение с ожидающей приёмкой.');
    }
    return this.prisma.supplierOffer.update({
      where: { id: offerId },
      data: { ...dto, lastVerifiedAt: new Date() },
    });
  }

  async listReceipts() {
    return this.prisma.stockReceipt.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        supplier: { select: { id: true, name: true } },
        warehouse: { select: { id: true, name: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                translations: { where: { locale: 'ru' }, select: { name: true } },
              },
            },
          },
        },
      },
    });
  }

  async receiveFromSupplier(
    supplierId: string,
    dto: CreateSupplierReceiptDto,
    userId: string,
  ) {
    const supplier = await this.requireSupplier(supplierId);
    if (supplier.status !== 'ACTIVE') {
      throw new BadRequestException('Одобрите поставщика перед оформлением поступления.');
    }
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
      select: { id: true, isActive: true },
    });
    if (!warehouse?.isActive) throw new NotFoundException('Активный склад не найден.');

    const duplicateOfferIds = new Set<string>();
    for (const item of dto.items) {
      if (duplicateOfferIds.has(item.offerId)) throw new BadRequestException('Товар в поступлении указан дважды.');
      duplicateOfferIds.add(item.offerId);
    }

    const receiptNumber = `AK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
    return this.prisma.$transaction(async (tx) => {
      const offers = await tx.supplierOffer.findMany({
        where: { id: { in: dto.items.map((item) => item.offerId) }, supplierId, isActive: true },
        include: { product: { select: { id: true, sku: true } } },
      });
      if (offers.length !== dto.items.length) {
        throw new BadRequestException('Проверьте список: некоторые предложения выключены или принадлежат другому поставщику.');
      }
      const offersById = new Map(offers.map((offer) => [offer.id, offer]));
      const totalItems = dto.items.reduce((total, item) => total + item.quantity, 0);

      const receipt = await tx.stockReceipt.create({
        data: {
          warehouseId: dto.warehouseId,
          supplierId,
          supplierName: supplier.name,
          receiptNumber,
          status: 'APPROVED',
          totalItems,
          notes: dto.notes,
          receivedBy: userId,
          approvedBy: userId,
          approvedAt: new Date(),
          items: {
            create: dto.items.map((item) => {
              const offer = offersById.get(item.offerId)!;
              return {
                supplierOfferId: offer.id,
                productId: offer.productId,
                expectedQuantity: item.quantity,
                receivedQuantity: item.quantity,
                purchasePrice: item.purchasePrice ?? offer.purchasePrice,
                currency: item.currency ?? offer.currency,
              };
            }),
          },
        },
        include: { items: true },
      });

      for (const item of dto.items) {
        const offer = offersById.get(item.offerId)!;
        const existing = await tx.stock.findUnique({ where: { warehouseId_productId: { warehouseId: dto.warehouseId, productId: offer.productId } } });
        const currency = item.currency ?? offer.currency;
        const price = Number(item.purchasePrice ?? offer.purchasePrice);
        const averageUnitCost = currency !== 'KGS' ? null
          : !existing || existing.quantity === 0 ? price
          : existing.averageUnitCost === null ? null
          : Math.round(((Number(existing.averageUnitCost) * existing.quantity + price * item.quantity) / (existing.quantity + item.quantity)) * 10000) / 10000;
        const stock = await tx.stock.upsert({
          where: { warehouseId_productId: { warehouseId: dto.warehouseId, productId: offer.productId } },
          create: {
            warehouseId: dto.warehouseId,
            productId: offer.productId,
            quantity: item.quantity,
            reserved: 0,
            available: item.quantity,
            averageUnitCost,
          },
          update: {
            quantity: { increment: item.quantity },
            available: { increment: item.quantity },
            averageUnitCost,
          },
        });
        await tx.stockMovement.create({
          data: {
            stockId: stock.id,
            warehouseId: dto.warehouseId,
            type: 'RECEIPT',
            quantity: item.quantity,
            reference: receiptNumber,
            notes: `Поступление от ${supplier.name}`,
            createdBy: userId,
          },
        });
        if (offer.availableQuantity !== null) {
          await tx.supplierOffer.update({
            where: { id: offer.id },
            data: { availableQuantity: Math.max(0, offer.availableQuantity - item.quantity) },
          });
        }
      }

      return tx.stockReceipt.findUnique({
        where: { id: receipt.id },
        include: {
          supplier: { select: { id: true, name: true } },
          warehouse: { select: { id: true, name: true } },
          items: {
            include: {
              product: { select: { sku: true, translations: { where: { locale: 'ru' }, select: { name: true } } } },
            },
          },
        },
      });
    });
  }

  async reverseReceipt(receiptId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.stockReceipt.findUnique({
        where: { id: receiptId },
        include: { items: true, supplier: { select: { name: true } } },
      });
      if (!receipt) throw new NotFoundException('Поступление не найдено.');
      if (receipt.status !== 'APPROVED') throw new BadRequestException('Отменить можно только подтверждённое поступление.');
      if (await tx.financeEntry.findFirst({ where: { receiptId, voidedAt: null } })) throw new BadRequestException('Сначала отмените связанную оплату закупки в финансах.');

      const totals = new Map<string, number>();
      for (const item of receipt.items) totals.set(item.productId, (totals.get(item.productId) ?? 0) + item.receivedQuantity);
      const stocks = new Map<string, any>();
      for (const [productId, quantity] of totals) {
        const stock = await tx.stock.findUnique({
          where: { warehouseId_productId: { warehouseId: receipt.warehouseId, productId } },
        });
        if (!stock || stock.quantity - stock.reserved < quantity) {
          throw new BadRequestException('Нельзя отменить поступление: часть товара уже продана или зарезервирована. Сверьте остаток и выполните корректировку вручную.');
        }
        stocks.set(productId, stock);
      }

      for (const [productId, quantity] of totals) {
        const stock = stocks.get(productId);
        await tx.stock.update({
          where: { id: stock.id },
          data: { quantity: { decrement: quantity }, available: { decrement: quantity }, averageUnitCost: null },
        });
        await tx.stockMovement.create({
          data: {
            stockId: stock.id,
            warehouseId: receipt.warehouseId,
            type: 'ADJUSTMENT',
            quantity,
            reference: receipt.receiptNumber,
            notes: `Сторно ошибочного поступления ${receipt.receiptNumber}`,
            createdBy: userId,
          },
        });
      }

      for (const item of receipt.items) {
        if (item.supplierOfferId) {
          await tx.supplierOffer.updateMany({
            where: { id: item.supplierOfferId, availableQuantity: { not: null } },
            data: { availableQuantity: { increment: item.receivedQuantity } },
          });
        }
      }

      return tx.stockReceipt.update({
        where: { id: receiptId },
        data: {
          status: 'REJECTED',
          notes: [receipt.notes, `Отменено администратором ${userId}`].filter(Boolean).join('\n'),
          approvedAt: null,
          approvedBy: null,
        },
      });
    });
  }

  private async requireSupplier(supplierId: string) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier) throw new NotFoundException('Поставщик не найден.');
    return supplier;
  }
}
