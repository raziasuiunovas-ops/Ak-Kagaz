import { Module } from '@nestjs/common';
import { WarehouseController } from './warehouse.controller';
import { WarehouseService } from './warehouse.service';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  controllers: [WarehouseController, SuppliersController],
  providers: [WarehouseService, SuppliersService],
  exports: [WarehouseService, SuppliersService],
})
export class WarehouseModule {}
