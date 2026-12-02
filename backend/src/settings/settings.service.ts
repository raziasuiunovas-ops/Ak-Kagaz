import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateSettingDto, UpdateSettingDto } from './dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.storeSettings.findMany({
      orderBy: { key: 'asc' },
    });
  }

  async findPublic() {
    return this.prisma.storeSettings.findMany({
      where: { isPublic: true },
      orderBy: { key: 'asc' },
    });
  }

  async findOne(key: string) {
    return this.prisma.storeSettings.findUnique({
      where: { key },
    });
  }

  async create(dto: CreateSettingDto) {
    return this.prisma.storeSettings.create({
      data: dto,
    });
  }

  async update(key: string, dto: UpdateSettingDto) {
    return this.prisma.storeSettings.update({
      where: { key },
      data: dto,
    });
  }

  async upsert(key: string, value: string, type: string, description?: string, isPublic = false) {
    return this.prisma.storeSettings.upsert({
      where: { key },
      create: {
        key,
        value,
        type: type as any,
        description,
        isPublic,
      },
      update: {
        value,
      },
    });
  }

  async bulkUpsert(settings: { key: string; value: string; type: string; description?: string; isPublic?: boolean }[]) {
    const results = [];
    for (const setting of settings) {
      const result = await this.upsert(
        setting.key,
        setting.value,
        setting.type,
        setting.description,
        setting.isPublic ?? false,
      );
      results.push(result);
    }
    return results;
  }

  async delete(key: string) {
    return this.prisma.storeSettings.delete({
      where: { key },
    });
  }
}
