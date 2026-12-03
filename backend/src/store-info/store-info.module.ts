import { Module } from '@nestjs/common';
import { StoreInfoService } from './store-info.service';
import { StoreInfoController } from './store-info.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [StoreInfoController],
  providers: [StoreInfoService],
  exports: [StoreInfoService],
})
export class StoreInfoModule {}
