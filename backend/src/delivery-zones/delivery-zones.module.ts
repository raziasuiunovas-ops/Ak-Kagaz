import { Module } from '@nestjs/common';
import { DeliveryZonesController } from './delivery-zones.controller';
import { DeliveryZonesService } from './delivery-zones.service';
import { PrismaService } from '../common/services/prisma.service';

@Module({
  controllers: [DeliveryZonesController],
  providers: [DeliveryZonesService, PrismaService],
  exports: [DeliveryZonesService],
})
export class DeliveryZonesModule {}
