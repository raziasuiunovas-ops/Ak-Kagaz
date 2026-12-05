import { Controller, Get, Query, Param, NotFoundException } from '@nestjs/common';
import { PromotionsService } from './promotions.service';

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

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const promotion = await this.promotionsService.findOne(id);
    if (!promotion) {
      throw new NotFoundException(`Promotion with ID ${id} not found`);
    }
    return promotion;
  }
}
