import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params?: { skip?: number; take?: number; isActive?: boolean }) {
    const { skip = 0, take = 100, isActive } = params || {};

    const where = isActive !== undefined ? { isActive } : {};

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
  }

  async findActive(params?: { take?: number }) {
    const { take } = params || {};

    return this.prisma.productPromotion.findMany({
      where: { isActive: true },
      take,
      orderBy: { sortOrder: 'asc' },
    });
  }
}
