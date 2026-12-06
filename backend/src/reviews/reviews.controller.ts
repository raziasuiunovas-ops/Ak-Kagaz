import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import {
  CreateProductReviewDto,
  CreateReviewDto,
  ReviewMediaUploadDto,
  UpdateReviewDto,
  ApproveReviewDto,
  RejectReviewDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  // ============================================================
  // PUBLIC ENDPOINTS
  // ============================================================

  // Получение одобренных отзывов (для главной страницы)
  // ВАЖНО: должно быть ДО @Get() с query параметрами!
  @Get('approved')
  async findApproved(@Query('limit') limit?: string) {
    return this.service.findApproved(limit ? +limit : 10);
  }

  @Get('product/:productId')
  async findProductReviews(
    @Param('productId') productId: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.findProductReviews(productId, limit ? +limit : 50);
  }

  @Post('product/upload-url')
  @UseGuards(JwtAuthGuard)
  async createProductReviewUploadUrl(
    @Body() dto: ReviewMediaUploadDto,
    @Request() req: any,
  ) {
    return this.service.createProductReviewUploadUrl(req.user.userId, dto);
  }

  @Post('product/:productId')
  @UseGuards(JwtAuthGuard)
  async createProductReview(
    @Param('productId') productId: string,
    @Body() dto: CreateProductReviewDto,
    @Request() req: any,
  ) {
    return this.service.createProductReview(productId, dto, req.user.userId);
  }

  // Создание отзыва (может быть с авторизацией или без)
  @Post()
  async create(@Body() dto: CreateReviewDto, @Request() req: any) {
    const userId = req.user?.userId; // Опционально - если пользователь авторизован
    return this.service.create(dto, userId);
  }

  // ============================================================
  // ADMIN ENDPOINTS
  // ============================================================

  // Список всех отзывов с фильтрацией (для админки)
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('productId') productId?: string,
    @Query('status') status?: string
  ) {
    return this.service.findAll(page ? +page : 1, limit ? +limit : 20, productId, status);
  }

  // Одобрение отзыва
  @Put(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async approve(@Param('id') id: string, @Body() dto: ApproveReviewDto, @Request() req: any) {
    return this.service.approve(id, req.user.userId, dto.moderationNotes);
  }

  // Отклонение отзыва
  @Put(':id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async reject(@Param('id') id: string, @Body() dto: RejectReviewDto, @Request() req: any) {
    return this.service.reject(id, req.user.userId, dto.moderationNotes);
  }

  // Получение одного отзыва по ID
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  // Обновление отзыва
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async update(@Param('id') id: string, @Body() dto: UpdateReviewDto, @Request() req: any) {
    return this.service.update(id, dto, req.user.userId);
  }

  // Удаление отзыва
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
