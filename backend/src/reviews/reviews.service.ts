import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { StorageService } from '../common/services/storage.service';
import {
  CreateProductReviewDto,
  CreateReviewDto,
  ReviewMediaUploadDto,
  ReviewMediaTypeDto,
  UpdateReviewDto,
} from './dto';

const MAX_REVIEW_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_REVIEW_VIDEO_BYTES = 100 * 1024 * 1024;
const REVIEW_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const REVIEW_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime']);

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async findProductReviews(productId: string, limit = 50) {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) throw new NotFoundException('Product not found');

    const requestedLimit = Number.isFinite(limit) ? Math.trunc(limit) : 50;
    const take = Math.min(Math.max(requestedLimit, 1), 50);
    const where = { productId, status: 'APPROVED' as const };
    const [data, count, ratingAggregate] = await Promise.all([
      this.prisma.review.findMany({
        where,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
        },
      }),
      this.prisma.review.count({ where }),
      this.prisma.review.aggregate({ where, _avg: { rating: true } }),
    ]);

    return {
      data,
      stats: {
        count,
        averageRating: ratingAggregate._avg.rating ?? 0,
      },
    };
  }

  async createProductReviewUploadUrl(userId: string, dto: ReviewMediaUploadDto) {
    const isImage = REVIEW_IMAGE_TYPES.has(dto.contentType);
    const isVideo = REVIEW_VIDEO_TYPES.has(dto.contentType);
    if (!isImage && !isVideo) {
      throw new BadRequestException('Use JPG, PNG, or WebP photos and MP4 or MOV videos');
    }

    const maxSize = isImage ? MAX_REVIEW_IMAGE_BYTES : MAX_REVIEW_VIDEO_BYTES;
    if (dto.size > maxSize) {
      throw new BadRequestException(isImage ? 'Each photo must be 10 MB or smaller' : 'The video must be 100 MB or smaller');
    }

    return this.storage.getPresignedUploadUrl(`reviews/${userId}`, dto.filename, dto.contentType);
  }

  async createProductReview(productId: string, dto: CreateProductReviewDto, userId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) throw new NotFoundException('Product not found');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const media = dto.media ?? [];
    const photos = media.filter((item) => item.type === ReviewMediaTypeDto.IMAGE);
    const videos = media.filter((item) => item.type === ReviewMediaTypeDto.VIDEO);
    if (photos.length > 5 || videos.length > 1) {
      throw new BadRequestException('A review can contain up to 5 photos and 1 video');
    }

    const userMediaPrefix = `reviews/${userId}/`;
    for (const item of media) {
      if (!item.key.startsWith(userMediaPrefix) || item.key.includes('..') || item.key.includes('\\')) {
        throw new BadRequestException('Review media key is invalid');
      }

      let metadata: { contentLength?: number; contentType?: string };
      try {
        metadata = await this.storage.getFileMetadata(item.key);
      } catch {
        throw new BadRequestException('A review attachment could not be found in storage');
      }

      const allowedTypes = item.type === ReviewMediaTypeDto.IMAGE ? REVIEW_IMAGE_TYPES : REVIEW_VIDEO_TYPES;
      const maxSize = item.type === ReviewMediaTypeDto.IMAGE ? MAX_REVIEW_IMAGE_BYTES : MAX_REVIEW_VIDEO_BYTES;
      if (!metadata.contentType || !allowedTypes.has(metadata.contentType)) {
        throw new BadRequestException('Review attachment type is invalid');
      }
      if (!metadata.contentLength || metadata.contentLength > maxSize) {
        throw new BadRequestException('Review attachment is larger than allowed');
      }
    }

    const authorName = [user.profile?.firstName, user.profile?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim() || user.email.split('@')[0];

    return this.prisma.review.create({
      data: {
        productId,
        userId,
        rating: dto.rating,
        title: dto.title?.trim() || null,
        comment: dto.comment.trim(),
        authorName,
        source: 'Онлайн',
        status: 'APPROVED',
        verifiedPurchase: false,
        ...(media.length > 0 ? {
          images: {
            create: media.map((item, sortOrder) => ({
              url: this.storage.getPublicFileUrl(item.key),
              mediaType: item.type === ReviewMediaTypeDto.VIDEO ? 'VIDEO' : 'IMAGE',
              sortOrder,
            })),
          },
        } : {}),
      },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });
  }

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
      where: { status: 'APPROVED', productId: null },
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
