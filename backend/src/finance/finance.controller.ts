import { Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { FinanceService } from './finance.service';

@Controller('finance')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'ADMIN')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}
  @Get('overview') @Roles('SUPER_ADMIN', 'ADMIN', 'ACCOUNTANT') overview(@Query('from') from?: string, @Query('to') to?: string) { return this.finance.overview(from, to); }
  @Get('sale-stock') saleStock(@Query('search') search?: string, @Query('warehouseId') warehouseId?: string) { return this.finance.saleStock(search, warehouseId); }
  @Post('accounts') account(@Body() body: any) { return this.finance.createAccount(body); }
  @Post('entries')
  @UseInterceptors(FileInterceptor('receipt', { storage: memoryStorage(), limits: { fileSize: 3 * 1024 * 1024 } }))
  entry(@Body() body: any, @Req() req: any, @UploadedFile() file?: Express.Multer.File) { return this.finance.createEntry(body, req.user.userId, file); }
  @Get('entries/:id/receipt') @Roles('SUPER_ADMIN', 'ADMIN', 'ACCOUNTANT') receipt(@Param('id') id: string) { return this.finance.getReceipt(id); }
  @Post('entries/:id/void') voidEntry(@Param('id') id: string, @Body() body: any, @Req() req: any) { return this.finance.voidEntry(id, body.reason, req.user.userId); }
  @Post('closings') close(@Body() body: any, @Req() req: any) { return this.finance.close(body, req.user.userId); }
  @Post('cost-basis') cost(@Body() body: any, @Req() req: any) { return this.finance.setCost(body, req.user.userId); }
}
