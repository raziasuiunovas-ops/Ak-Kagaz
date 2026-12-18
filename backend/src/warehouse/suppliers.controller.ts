import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateSupplierDto,
  CreateSupplierOfferDto,
  CreateSupplierReceiptDto,
  UpdateSupplierDto,
  UpdateSupplierOfferDto,
  UpdateSupplierStatusDto,
} from './dto/supplier.dto';
import { CreateSupplierOffersDto } from './dto/supplier.dto';
import { SuppliersService } from './suppliers.service';

@Controller('warehouse/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get('suppliers')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  listSuppliers() {
    return this.suppliers.listSuppliers();
  }

  @Post('suppliers')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  createSupplier(@Body() dto: CreateSupplierDto) {
    return this.suppliers.createSupplier(dto);
  }

  @Patch('suppliers/:supplierId')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  updateSupplier(@Param('supplierId') supplierId: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliers.updateSupplier(supplierId, dto);
  }

  @Patch('suppliers/:supplierId/status')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  setSupplierStatus(
    @Param('supplierId') supplierId: string,
    @Body() dto: UpdateSupplierStatusDto,
    @Request() req: any,
  ) {
    return this.suppliers.setSupplierStatus(supplierId, dto, req.user.userId);
  }

  @Get('products')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  searchProducts(@Query('search') search?: string) {
    return this.suppliers.searchProducts(search);
  }

  @Get('suppliers/:supplierId/offers')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  listOffers(@Param('supplierId') supplierId: string) {
    return this.suppliers.listOffers(supplierId);
  }

  @Post('suppliers/:supplierId/offers')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  saveOffer(@Param('supplierId') supplierId: string, @Body() dto: CreateSupplierOfferDto) {
    return this.suppliers.saveOffer(supplierId, dto);
  }

  @Post('suppliers/:supplierId/offers/bulk')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  saveOffers(@Param('supplierId') supplierId: string, @Body() dto: CreateSupplierOffersDto) {
    return this.suppliers.saveOffers(supplierId, dto.offers);
  }

  @Patch('offers/:offerId')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  updateOffer(@Param('offerId') offerId: string, @Body() dto: UpdateSupplierOfferDto) {
    return this.suppliers.updateOffer(offerId, dto);
  }

  @Get('receipts')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  listReceipts() {
    return this.suppliers.listReceipts();
  }

  @Post('suppliers/:supplierId/receipts')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE')
  receiveFromSupplier(
    @Param('supplierId') supplierId: string,
    @Body() dto: CreateSupplierReceiptDto,
    @Request() req: any,
  ) {
    return this.suppliers.receiveFromSupplier(supplierId, dto, req.user.userId);
  }

  @Post('receipts/:receiptId/reverse')
  @Roles('SUPER_ADMIN', 'ADMIN', 'MANAGER')
  reverseReceipt(@Param('receiptId') receiptId: string, @Request() req: any) {
    return this.suppliers.reverseReceipt(receiptId, req.user.userId);
  }
}
