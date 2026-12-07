import { Body, Controller, Get, Post, Put, Query, Param, NotFoundException, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateProductPromotionDto } from './dto/create-product-promotion.dto';
import { UpdateProductPromotionDto } from './dto/update-product-promotion.dto';

@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('isActive') isActive?: string,
  ) {
    const skip = page ? (parseInt(page) - 1) * parseInt(pageSize || '20') : 0;
    const take = pageSize ? parseInt(pageSize) : 100;
    const active = isActive === 'true' ? true : isActive === 'false' ? false : undefined;

    return this.promotionsService.findAll({ skip, take, isActive: active });
  }

  @Get('active')
  findActive(@Query('take') take?: string) {
    const takeNum = take ? parseInt(take) : undefined;
    return this.promotionsService.findActive({ take: takeNum });
  }

  @Get('debug')
  async debug() {
    return this.promotionsService.debug();
  }

  @Get('admin/summary')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  getAdminSummary() {
    return this.promotionsService.getAdminSummary();
  }

  @Get('admin/list')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  findAllForAdmin(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.promotionsService.findAllForAdmin({
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      search,
    });
  }

  @Get('admin/products')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  findProductsForAdmin(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.promotionsService.findProductsForAdmin({
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      search,
    });
  }

  @Post('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @HttpCode(HttpStatus.CREATED)
  createForAdmin(@Body() dto: CreateProductPromotionDto) {
    return this.promotionsService.createForAdmin(dto);
  }

  @Put('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  updateForAdmin(@Param('id') id: string, @Body() dto: UpdateProductPromotionDto) {
    return this.promotionsService.updateForAdmin(id, dto);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const promotion = await this.promotionsService.findOne(id);
    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }
    return promotion;
  }
}
