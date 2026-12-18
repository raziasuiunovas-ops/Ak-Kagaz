import { Controller, Get, Post, Body, Query, UseGuards, Request } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';
import { StockAdjustmentDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('warehouse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WarehouseController {
  constructor(private readonly service: WarehouseService) {}

  @Get('admin/inventory')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  async getAdminInventory(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    const parsedPage = Number.parseInt(page ?? '1', 10);
    const parsedPageSize = Number.parseInt(pageSize ?? '50', 10);
    const currentPage = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
    const take = Number.isFinite(parsedPageSize) ? Math.min(100, Math.max(1, parsedPageSize)) : 50;

    return this.service.getAdminInventory({
      page: currentPage,
      pageSize: take,
      search,
    });
  }

  @Get('stock')
  @Roles('SUPER_ADMIN', 'ADMIN', 'WAREHOUSE')
  async getStock(@Query('productId') productId: string, @Query('warehouseId') warehouseId?: string) {
    return this.service.getStock(productId, warehouseId);
  }

  @Post('adjust')
  @Roles('SUPER_ADMIN', 'ADMIN', 'WAREHOUSE')
  async adjustStock(@Body() dto: StockAdjustmentDto, @Request() req: any) {
    return this.service.adjustStock(dto, req.user.userId);
  }
}
