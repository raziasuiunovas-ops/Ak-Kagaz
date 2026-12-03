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
import { diskStorage } from 'multer';
import { extname } from 'path';
import { StoreInfoService } from './store-info.service';
import { CreateStoreInfoDto, UpdateStoreInfoDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('store-info')
export class StoreInfoController {
  constructor(private readonly storeInfoService: StoreInfoService) {}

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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'manager')
  create(@Body() createDto: CreateStoreInfoDto) {
    return this.storeInfoService.create(createDto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'manager')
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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'manager')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: process.env.VERCEL 
        ? require('multer').memoryStorage() // Use memory storage on Vercel
        : diskStorage({
            destination: './uploads/store-info',
            filename: (req, file, callback) => {
              const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
              const ext = extname(file.originalname);
              callback(null, `store-info-${uniqueSuffix}${ext}`);
            },
          }),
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
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // On Vercel, we can't save to disk - would need to upload to S3/Cloudinary
    // For now, return error message
    if (process.env.VERCEL) {
      throw new BadRequestException(
        'File upload is not supported on serverless deployment. Please use S3 or Cloudinary for image storage.'
      );
    }

    return {
      imageUrl: `/uploads/store-info/${file.filename}`,
      filename: file.filename,
    };
  }
}
