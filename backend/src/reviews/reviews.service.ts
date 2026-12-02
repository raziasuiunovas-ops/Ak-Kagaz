import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateReviewDto, UpdateReviewDto } from './dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateReviewDto, userId?: string) {
    // Если productId указан, проверяем существование продукта
    if (dto.productId) {
      const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
      if (!product) throw new NotFoundException('Product not found');
    }

    // Создаем временного пользователя если нет userId
    let actualUserId = userId;
    if (!actualUserId) {
      // Создаем анонимного пользователя или используем специального системного пользователя
      const tempUser = await this.prisma.user.upsert({
        where: { email: `review-${Date.now()}@anonymous.local` },
        update: {},
        create: {
          email: `review-${Date.now()}@anonymous.local`,
          status: 'ACTIVE',
          profile: {
            create: {
              firstName: dto.authorName,
            },
          },
        },
      });
      actualUserId = tempUser.id;
    }

    return this.prisma.review.create({
      data: {
        productId: dto.productId || null,
        userId: actualUserId,
        rating: dto.rating,
        title: dto.title,
        comment: dto.comment,
        authorName: dto.authorName,
        source: dto.source || 'Вживую',
        status: 'PENDING',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
        product: { include: { translations: true } },
      },
    });
  }

  async findAll(page = 1, limit = 20, productId?: string, status?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (productId) where.productId = productId;
    if (status) where.status = status;

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          },
          product: { include: { translations: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.review.count({ where }),
    ]);
    return { data: reviews, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findApproved(limit = 10) {
    const reviews = await this.prisma.review.findMany({
      where: { status: 'APPROVED' },
      take: limit,
      include: {
        user: {
          select: {
            profile: { select: { firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return reviews;
  }

  async findOne(id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
        product: { include: { translations: true } },
      },
    });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  async update(id: string, dto: UpdateReviewDto, moderatorId: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');

    return this.prisma.review.update({
      where: { id },
      data: {
        ...dto,
        moderatedBy: moderatorId,
        moderatedAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  async approve(id: string, moderatorId: string, moderationNotes?: string) {
    return this.prisma.review.update({
      where: { id },
      data: {
        status: 'APPROVED',
        moderatedBy: moderatorId,
        moderatedAt: new Date(),
        moderationNotes,
      },
    });
  }

  async reject(id: string, moderatorId: string, moderationNotes: string) {
    return this.prisma.review.update({
      where: { id },
      data: {
        status: 'REJECTED',
        moderatedBy: moderatorId,
        moderatedAt: new Date(),
        moderationNotes,
      },
    });
  }

  async remove(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    return this.prisma.review.delete({ where: { id } });
  }
}
