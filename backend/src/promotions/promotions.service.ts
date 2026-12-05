import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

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

      // Fetch product slugs for each promotion
      const promotionsWithSlugs = await Promise.all(
        promotions.map(async (promotion) => {
          const product = await this.prisma.product.findUnique({
            where: { id: promotion.productId },
            select: { slug: true },
          });
          return {
            ...promotion,
            productSlug: product?.slug,
          };
        })
      );

      return promotionsWithSlugs;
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
