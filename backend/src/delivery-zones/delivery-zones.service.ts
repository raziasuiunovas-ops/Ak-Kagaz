import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';

@Injectable()
export class DeliveryZonesService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveZones() {
    const zones = await this.prisma.deliveryZone.findMany({
      where: { 
        isActive: true,
        city: {
          not: 'other' // Exclude default fallback zone
        }
      },
      select: {
        id: true,
        name: true,
        city: true,
        baseFee: true,
        freeDeliveryThreshold: true,
        isActive: true,
      },
      orderBy: {
        baseFee: 'asc',
      },
    });

    // Remove duplicates by city (case insensitive)
    const uniqueZones = zones.filter((zone: any, index: number, self: any[]) =>
      index === self.findIndex((z: any) => 
        z.city.toLowerCase() === zone.city.toLowerCase()
      )
    );

    return uniqueZones;
  }
}
