import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { StoreInfoService } from './store-info.service';
import { CreateStoreInfoDto, UpdateStoreInfoDto, GetUploadUrlDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { StorageService } from '../common/services/storage.service';

@Controller('store-info')
export class StoreInfoController {
  constructor(
    private readonly storeInfoService: StoreInfoService,
    private readonly storageService: StorageService,
  ) {}

  @Get()
  findAll() {
    return this.storeInfoService.findAll();
  }

  @Get('key/:key')
  findByKey(@Param('key') key: string) {
    return this.storeInfoService.findByKey(key);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.storeInfoService.findOne(id);
  }

  @Post()
  // Временно убираем guards для отладки
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin', 'manager')
  create(@Body() createDto: CreateStoreInfoDto) {
    return this.storeInfoService.create(createDto);
  }

  @Patch(':id')
  // Временно убираем guards для отладки
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin', 'manager')
  update(@Param('id') id: string, @Body() updateDto: UpdateStoreInfoDto) {
    return this.storeInfoService.update(id, updateDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('id') id: string) {
    return this.storeInfoService.remove(id);
  }

  @Post('upload')
  // Временно убираем guards для отладки
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin', 'manager')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(), // Always use memory storage for cloud upload
      fileFilter: (req, file, callback) => {
        if (!file.originalname.match(/\.(jpg|jpeg|png|gif|webp)$/)) {
          return callback(
            new BadRequestException('Only image files are allowed!'),
            false,
          );
        }
        callback(null, true);
      },
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
    }),
  )
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    try {
      console.log('Upload started:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
      });

      // Upload to Neon Object Storage
      const imageUrl = await this.storageService.uploadFile(file, 'store-info');

      console.log('Upload successful:', imageUrl);

      return {
        imageUrl,
        filename: file.originalname,
      };
    } catch (error: any) {
      console.error('Upload error:', error);
      throw new BadRequestException(`Failed to upload image: ${error?.message || 'Unknown error'}`);
    }
  }

  @Post('test-upload')
  async testUpload() {
    return {
      message: 'Test endpoint works',
      timestamp: new Date().toISOString(),
    };
  }

  @Post('get-upload-url')
  // Убираем авторизацию для теста
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin', 'manager')
  async getUploadUrl(@Body() dto: GetUploadUrlDto) {
    try {
      console.log('Getting upload URL for:', dto);
      const result = await this.storageService.getPresignedUploadUrl(
        'store-info',
        dto.filename,
        dto.contentType,
      );
      console.log('Generated upload URL:', result);
      return result;
    } catch (error: any) {
      console.error('Failed to generate upload URL:', error);
      throw new BadRequestException(`Failed to generate upload URL: ${error?.message || 'Unknown error'}`);
    }
  }

  @Get('signed-url')
  async getSignedUrl(@Param('url') url: string) {
    try {
      const signedUrl = await this.storageService.getPresignedReadUrl(decodeURIComponent(url));
      return { signedUrl };
    } catch (error: any) {
      throw new BadRequestException(`Failed to generate signed URL: ${error?.message || 'Unknown error'}`);
    }
  }
}
