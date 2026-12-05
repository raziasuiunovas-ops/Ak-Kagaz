import { Controller, Get } from '@nestjs/common';
import { DeliveryZonesService } from './delivery-zones.service';

@Controller('delivery-zones')
export class DeliveryZonesController {
  constructor(private readonly deliveryZonesService: DeliveryZonesService) {}

  @Get()
  async getActiveDeliveryZones() {
    return this.deliveryZonesService.getActiveZones();
  }
}
