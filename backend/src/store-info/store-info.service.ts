import {
  Injectable,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { StorageService } from '../common/services/storage.service';
import { CreateStoreInfoDto, UpdateStoreInfoDto } from './dto';

@Injectable()
export class StoreInfoService {
  private readonly logger = new Logger(StoreInfoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async findAll() {
    try {
      return await this.prisma.storeInfo.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      this.logger.error('Failed to fetch store info', error);
      throw new InternalServerErrorException('Failed to fetch store info');
    }
  }

  async findOne(id: string) {
    const storeInfo = await this.prisma.storeInfo.findUnique({
      where: { id },
    });

    if (!storeInfo) {
      throw new NotFoundException(`Store info with ID ${id} not found`);
    }

    return storeInfo;
  }

  async findByKey(key: string) {
    return await this.prisma.storeInfo.findUnique({
      where: { key },
    });
  }

  async create(createDto: CreateStoreInfoDto) {
    try {
      return await this.prisma.storeInfo.create({
        data: createDto,
      });
    } catch (error) {
      this.logger.error('Failed to create store info', error);
      throw new InternalServerErrorException('Failed to create store info');
    }
  }

  async update(id: string, updateDto: UpdateStoreInfoDto) {
    const existing = await this.findOne(id); // Check if exists

    try {
      // If updating image and old image exists, delete it from storage
      if (updateDto.imageUrl && existing.imageUrl && updateDto.imageUrl !== existing.imageUrl) {
        // Only delete if it's from our storage (starts with endpoint URL)
        if (existing.imageUrl.includes('neon.tech')) {
          await this.storageService.deleteFile(existing.imageUrl);
        }
      }

      return await this.prisma.storeInfo.update({
        where: { id },
        data: updateDto,
      });
    } catch (error) {
      this.logger.error(`Failed to update store info ${id}`, error);
      throw new InternalServerErrorException('Failed to update store info');
    }
  }

  async remove(id: string) {
    const existing = await this.findOne(id); // Check if exists

    try {
      // Delete image from storage if exists
      if (existing.imageUrl && existing.imageUrl.includes('neon.tech')) {
        await this.storageService.deleteFile(existing.imageUrl);
      }

      return await this.prisma.storeInfo.delete({
        where: { id },
      });
    } catch (error) {
      this.logger.error(`Failed to delete store info ${id}`, error);
      throw new InternalServerErrorException('Failed to delete store info');
    }
  }
}
