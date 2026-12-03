import { Module } from '@nestjs/common';
import { StoreInfoService } from './store-info.service';
import { StoreInfoController } from './store-info.controller';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [CommonModule],
  controllers: [StoreInfoController],
  providers: [StoreInfoService],
  exports: [StoreInfoService],
})
export class StoreInfoModule {}
