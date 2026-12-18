// @ts-nocheck
import { IsString, IsNotEmpty, IsInt, Min, IsEnum, IsOptional } from 'class-validator';

const stockAdjustmentTypes = {
  RECEIPT: 'RECEIPT',
  SALE: 'SALE',
  ADJUSTMENT: 'ADJUSTMENT',
  RETURN: 'RETURN',
} as const;

export class StockAdjustmentDto {
  @IsString() @IsNotEmpty() productId: string;
  @IsString() @IsNotEmpty() warehouseId: string;
  @IsInt() @Min(1) quantity: number;
  @IsEnum(stockAdjustmentTypes) type: keyof typeof stockAdjustmentTypes;
  @IsString() @IsOptional() reason?: string;
}

export {
  CreateSupplierDto,
  UpdateSupplierDto,
  UpdateSupplierStatusDto,
  CreateSupplierOfferDto,
  UpdateSupplierOfferDto,
  CreateSupplierReceiptDto,
} from './supplier.dto';
