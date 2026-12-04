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
      return await this.prisma.productPromotion.findMany({
        where: { isActive: true },
        take,
        orderBy: { sortOrder: 'asc' },
      });
    } catch (error) {
      console.error('Error fetching active promotions:', error);
      return [];
    }
  }
}
