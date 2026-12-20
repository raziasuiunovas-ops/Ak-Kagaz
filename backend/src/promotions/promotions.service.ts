import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateProductPromotionDto } from './dto/create-product-promotion.dto';
import { UpdateProductPromotionDto } from './dto/update-product-promotion.dto';

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAdminSummary() {
    const [total, active, inactive] = await Promise.all([
      this.prisma.productPromotion.count(),
      this.prisma.productPromotion.count({ where: { isActive: true } }),
      this.prisma.productPromotion.count({ where: { isActive: false } }),
    ]);

    return { total, active, inactive };
  }

  async findAllForAdmin(params: { page?: number; limit?: number; search?: string } = {}) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(200, Math.max(1, params.limit ?? 100));
    const search = params.search?.trim();
    const matchingProducts = search
      ? await this.prisma.product.findMany({
          where: {
            OR: [
              { sku: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { translations: { some: { name: { contains: search, mode: 'insensitive' } } } },
            ],
          },
          select: { id: true },
          take: 300,
        })
      : [];
    const where = search
      ? {
          OR: [
            { nameRu: { contains: search, mode: 'insensitive' as const } },
            { nameKy: { contains: search, mode: 'insensitive' as const } },
            { productId: { in: matchingProducts.map((product) => product.id) } },
          ],
        }
      : {};

    const [promotions, total] = await Promise.all([
      this.prisma.productPromotion.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.productPromotion.count({ where }),
    ]);

    const productIds = [...new Set(promotions.map((promotion) => promotion.productId))];
    const products = productIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          select: {
            id: true,
            sku: true,
            slug: true,
            status: true,
            thumbnailUrl: true,
            translations: { select: { locale: true, name: true }, orderBy: { locale: 'asc' } },
          },
        })
      : [];
    const productById = new Map(products.map((product) => [product.id, product]));

    return {
      data: promotions.map((promotion) => {
        const product = productById.get(promotion.productId);
        const translations = product?.translations ?? [];
        return {
          ...promotion,
          product: product
            ? {
                id: product.id,
                sku: product.sku,
                slug: product.slug,
                status: product.status,
                thumbnailUrl: product.thumbnailUrl,
                nameRu: translations.find((translation) => translation.locale === 'ru')?.name ?? product.sku,
                nameKy: translations.find((translation) => translation.locale === 'ky')?.name ?? product.sku,
              }
            : null,
        };
      }),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findProductsForAdmin(params: { page?: number; limit?: number; search?: string } = {}) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(50, Math.max(1, params.limit ?? 12));
    const search = params.search?.trim();
    const now = new Date();
    const where = search
      ? {
          OR: [
            { sku: { contains: search, mode: 'insensitive' as const } },
            { slug: { contains: search, mode: 'insensitive' as const } },
            { translations: { some: { name: { contains: search, mode: 'insensitive' as const } } } },
          ],
        }
      : {};

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        include: {
          category: { select: { isActive: true } },
          translations: {
            select: { locale: true, name: true, description: true, shortDescription: true },
            orderBy: { locale: 'asc' },
          },
          images: { select: { url: true, sortOrder: true }, orderBy: { sortOrder: 'asc' } },
          prices: {
            where: {
              isActive: true,
              isEstimate: false,
              effectiveFrom: { lte: now },
              OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: now } }],
            },
            include: { tier: { select: { minQuantity: true, isActive: true } } },
            orderBy: { effectiveFrom: 'desc' },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: products.map((product) => {
        const prices = product.prices
          .filter((price) => price.tier.isActive)
          .sort((left, right) => left.tier.minQuantity - right.tier.minQuantity);
        const standardPrice = prices.find((price) => price.tier.minQuantity <= 1);
        const nameRu = product.translations.find((translation) => translation.locale === 'ru')?.name ?? product.sku;
        const nameKy = product.translations.find((translation) => translation.locale === 'ky')?.name ?? nameRu;
        const imageUrls = [...new Set(product.images.map((image) => image.url).filter(Boolean))];

        return {
          id: product.id,
          sku: product.sku,
          slug: product.slug,
          status: product.status,
          nameRu,
          nameKy,
          shortDescriptionRu: product.translations.find((translation) => translation.locale === 'ru')?.shortDescription ?? '',
          shortDescriptionKy: product.translations.find((translation) => translation.locale === 'ky')?.shortDescription ?? '',
          thumbnailUrl: product.thumbnailUrl ?? imageUrls[0] ?? null,
          imageUrls,
          originalPrice: standardPrice ? Number(standardPrice.sellingPrice) : null,
          currency: standardPrice?.currency ?? 'KGS',
          canPromote: product.status === 'ACTIVE' && product.category.isActive && !!standardPrice,
          cannotPromoteReason: product.status !== 'ACTIVE'
            ? 'Опубликуйте товар, чтобы добавить его в акцию.'
            : !product.category.isActive
              ? 'Сначала включите категорию товара.'
              : !standardPrice
                ? 'Сначала укажите розничную цену товара.'
                : null,
        };
      }),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async createForAdmin(dto: CreateProductPromotionDto) {
    this.assertNames(dto.nameRu, dto.nameKy);
    const product = await this.getProductForPromotion(dto.productId);
    const originalPrice = this.getProductRetailPrice(product);
    this.assertProductCanBePromoted(product, originalPrice);
    this.assertPromotionPrice(Number(dto.promotionalPrice), Number(originalPrice?.sellingPrice));
    this.assertDates(dto.startDate ? new Date(dto.startDate) : new Date(), dto.endDate ? new Date(dto.endDate) : null);

    const existing = await this.prisma.productPromotion.findFirst({
      where: { productId: dto.productId, isActive: true },
      select: { id: true },
    });
    if (existing && (dto.isActive ?? true)) {
      throw new ConflictException('Для этого товара уже есть активная акция. Отредактируйте её вместо создания второй.');
    }

    const lastOrder = await this.prisma.productPromotion.aggregate({ _max: { sortOrder: true } });
    const imageUrls = [...new Set(product.images.map((image) => image.url).filter(Boolean))];

    return this.prisma.productPromotion.create({
      data: {
        productId: product.id,
        nameRu: dto.nameRu.trim(),
        nameKy: dto.nameKy.trim(),
        descriptionRu: this.trimOrNull(dto.descriptionRu),
        descriptionKy: this.trimOrNull(dto.descriptionKy),
        shortDescriptionRu: this.trimOrNull(dto.shortDescriptionRu),
        shortDescriptionKy: this.trimOrNull(dto.shortDescriptionKy),
        promotionalPrice: dto.promotionalPrice,
        originalPrice: originalPrice!.sellingPrice,
        thumbnailUrl: product.thumbnailUrl ?? imageUrls[0] ?? null,
        imageUrls,
        badgeText: dto.badgeText?.trim() || 'АКЦИЯ',
        badgeColor: dto.badgeColor || '#dc2626',
        startDate: dto.startDate ? new Date(dto.startDate) : new Date(),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? ((lastOrder._max.sortOrder ?? -1) + 1),
      },
    });
  }

  async updateForAdmin(id: string, dto: UpdateProductPromotionDto) {
    const current = await this.prisma.productPromotion.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Акция не найдена.');

    const productChanged = !!dto.productId && dto.productId !== current.productId;
    const product = productChanged ? await this.getProductForPromotion(dto.productId!) : null;
    const productPrice = product ? this.getProductRetailPrice(product) : null;
    if (product && productPrice) this.assertProductCanBePromoted(product, productPrice);

    const productId = product?.id ?? current.productId;
    const originalPrice = Number(productPrice?.sellingPrice ?? current.originalPrice);
    const promotionalPrice = Number(dto.promotionalPrice ?? current.promotionalPrice);
    if (productChanged || dto.promotionalPrice !== undefined) {
      this.assertPromotionPrice(promotionalPrice, originalPrice);
    }

    if (dto.nameRu !== undefined || dto.nameKy !== undefined) {
      this.assertNames(dto.nameRu ?? current.nameRu, dto.nameKy ?? current.nameKy);
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : current.startDate;
    const endDate = dto.endDate === undefined
      ? current.endDate
      : dto.endDate === null
        ? null
        : new Date(dto.endDate);
    if (dto.startDate !== undefined || dto.endDate !== undefined) {
      this.assertDates(startDate, endDate);
    }

    if ((productChanged || (dto.isActive === true && !current.isActive)) && (dto.isActive ?? true)) {
      const otherActive = await this.prisma.productPromotion.findFirst({
        where: { productId, isActive: true, id: { not: current.id } },
        select: { id: true },
      });
      if (otherActive) {
        throw new ConflictException('Для этого товара уже есть активная акция. Сначала отключите её.');
      }
    }

    const productTranslations = product?.translations ?? [];
    const imageUrls = product ? [...new Set(product.images.map((image) => image.url).filter(Boolean))] : null;

    return this.prisma.productPromotion.update({
      where: { id },
      data: {
        ...(productChanged ? { productId, originalPrice } : {}),
        ...(dto.nameRu !== undefined ? { nameRu: dto.nameRu.trim() } : productChanged ? { nameRu: productTranslations.find((translation) => translation.locale === 'ru')?.name ?? product?.sku ?? current.nameRu } : {}),
        ...(dto.nameKy !== undefined ? { nameKy: dto.nameKy.trim() } : productChanged ? { nameKy: productTranslations.find((translation) => translation.locale === 'ky')?.name ?? product?.sku ?? current.nameKy } : {}),
        ...(dto.descriptionRu !== undefined ? { descriptionRu: this.trimOrNull(dto.descriptionRu) } : productChanged ? { descriptionRu: productTranslations.find((translation) => translation.locale === 'ru')?.description ?? null } : {}),
        ...(dto.descriptionKy !== undefined ? { descriptionKy: this.trimOrNull(dto.descriptionKy) } : productChanged ? { descriptionKy: productTranslations.find((translation) => translation.locale === 'ky')?.description ?? null } : {}),
        ...(dto.shortDescriptionRu !== undefined ? { shortDescriptionRu: this.trimOrNull(dto.shortDescriptionRu) } : productChanged ? { shortDescriptionRu: productTranslations.find((translation) => translation.locale === 'ru')?.shortDescription ?? null } : {}),
        ...(dto.shortDescriptionKy !== undefined ? { shortDescriptionKy: this.trimOrNull(dto.shortDescriptionKy) } : productChanged ? { shortDescriptionKy: productTranslations.find((translation) => translation.locale === 'ky')?.shortDescription ?? null } : {}),
        ...(dto.promotionalPrice !== undefined ? { promotionalPrice } : {}),
        ...(productChanged && product ? { thumbnailUrl: product.thumbnailUrl ?? imageUrls?.[0] ?? null, imageUrls: imageUrls ?? [] } : {}),
        ...(dto.badgeText !== undefined ? { badgeText: dto.badgeText.trim() || 'АКЦИЯ' } : {}),
        ...(dto.badgeColor !== undefined ? { badgeColor: dto.badgeColor } : {}),
        ...(dto.startDate !== undefined ? { startDate } : {}),
        ...(dto.endDate !== undefined ? { endDate } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
  }

  private async getProductForPromotion(productId: string) {
    const now = new Date();
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
        category: { select: { isActive: true } },
        translations: {
          select: { locale: true, name: true, description: true, shortDescription: true },
          orderBy: { locale: 'asc' },
        },
        images: { select: { url: true, sortOrder: true }, orderBy: { sortOrder: 'asc' } },
        prices: {
          where: {
            isActive: true,
            isEstimate: false,
            effectiveFrom: { lte: now },
            OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: now } }],
          },
          include: { tier: { select: { minQuantity: true, isActive: true } } },
          orderBy: { effectiveFrom: 'desc' },
        },
      },
    });

    if (!product) throw new NotFoundException('Товар не найден.');
    return product;
  }

  private getProductRetailPrice(product: Awaited<ReturnType<PromotionsService['getProductForPromotion']>>) {
    return product.prices
      .filter((price) => price.tier.isActive && price.tier.minQuantity <= 1)
      .sort((left, right) => left.tier.minQuantity - right.tier.minQuantity)[0] ?? null;
  }

  private assertProductCanBePromoted(
    product: Awaited<ReturnType<PromotionsService['getProductForPromotion']>>,
    price: ReturnType<PromotionsService['getProductRetailPrice']>,
  ) {
    if (product.status !== 'ACTIVE') throw new BadRequestException('Добавить в акцию можно только опубликованный товар.');
    if (!product.category.isActive) throw new BadRequestException('Категория товара выключена. Сначала включите категорию.');
    if (!price) throw new BadRequestException('У товара нет действующей розничной цены.');
  }

  private assertPromotionPrice(promotionalPrice: number, originalPrice: number) {
    if (!Number.isFinite(promotionalPrice) || promotionalPrice <= 0) {
      throw new BadRequestException('Укажите цену акции больше нуля.');
    }
    if (promotionalPrice >= originalPrice) {
      throw new BadRequestException('Цена акции должна быть ниже обычной цены товара.');
    }
  }

  private assertNames(nameRu: string, nameKy: string) {
    if (!nameRu.trim() || !nameKy.trim()) {
      throw new BadRequestException('Укажите название акции на русском и кыргызском языках.');
    }
  }

  private assertDates(startDate: Date, endDate: Date | null) {
    if (Number.isNaN(startDate.getTime())) throw new BadRequestException('Проверьте дату начала акции.');
    if (endDate && Number.isNaN(endDate.getTime())) throw new BadRequestException('Проверьте дату окончания акции.');
    if (endDate && endDate < startDate) throw new BadRequestException('Дата окончания не может быть раньше даты начала.');
  }

  private trimOrNull(value: string | null | undefined) {
    const trimmed = value?.trim();
    return trimmed || null;
  }

  async findAll(params?: { skip?: number; take?: number; isActive?: boolean }) {
    const { skip = 0, take = 100, isActive } = params || {};

    const where = isActive !== undefined ? { isActive } : {};

    try {
      const [items, total] = await Promise.all([
        this.prisma.productPromotion.findMany({
          where,
          skip,
          take,
          orderBy: { sortOrder: 'asc' },
        }),
        this.prisma.productPromotion.count({ where }),
      ]);

      return { items, total };
    } catch (error) {
      console.error('Error fetching promotions:', error);
      return { items: [], total: 0 };
    }
  }

  async findActive(params?: { take?: number }) {
    const { take } = params || {};

    try {
      const promotions = await this.prisma.productPromotion.findMany({
        where: { isActive: true },
        take,
        orderBy: { sortOrder: 'asc' },
      });

      // Resolve all slugs in one query for the storefront cards.
      const products = await this.prisma.product.findMany({
        where: { id: { in: [...new Set(promotions.map((promotion) => promotion.productId))] } },
        select: { id: true, slug: true },
      });
      const slugs = new Map(products.map((product) => [product.id, product.slug]));
      return promotions.map((promotion) => ({ ...promotion, productSlug: slugs.get(promotion.productId) }));
    } catch (error) {
      console.error('Error fetching active promotions:', error);
      return [];
    }
  }

  async debug() {
    try {
      const total = await this.prisma.productPromotion.count();
      const active = await this.prisma.productPromotion.count({ where: { isActive: true } });
      const inactive = await this.prisma.productPromotion.count({ where: { isActive: false } });
      const sample = await this.prisma.productPromotion.findMany({ take: 3 });

      return {
        total,
        active,
        inactive,
        sample,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      return {
        error: error.message,
        stack: error.stack,
      };
    }
  }

  async findOne(id: string) {
    try {
      const promotion = await this.prisma.productPromotion.findUnique({
        where: { id },
      });

      if (!promotion) {
        return null;
      }

      // Try to fetch the product to get the slug
      const product = await this.prisma.product.findUnique({
        where: { id: promotion.productId },
        select: { slug: true },
      });

      return {
        ...promotion,
        productSlug: product?.slug,
      };
    } catch (error) {
      console.error(`Error fetching promotion with ID ${id}:`, error);
      return null;
    }
  }
}
