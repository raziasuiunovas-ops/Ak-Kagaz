import {
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsEnum,
  Min,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const supplierStatuses = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const;

export class CreateSupplierDto {
  @IsString() @IsNotEmpty() @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(160) contactName?: string | null;
  @IsOptional() @IsString() @MaxLength(40) phone?: string | null;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string | null;
  @IsOptional() @IsString() @MaxLength(120) city?: string | null;
  @IsOptional() @IsString() @MaxLength(240) address?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string | null;
}

export class UpdateSupplierDto {
  @IsOptional() @IsString() @MaxLength(160) name?: string;
  @IsOptional() @IsString() @MaxLength(160) contactName?: string | null;
  @IsOptional() @IsString() @MaxLength(40) phone?: string | null;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string | null;
  @IsOptional() @IsString() @MaxLength(120) city?: string | null;
  @IsOptional() @IsString() @MaxLength(240) address?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string | null;
}

export class UpdateSupplierStatusDto {
  @IsEnum(supplierStatuses)
  status!: (typeof supplierStatuses)[number];
}

export class CreateSupplierOfferDto {
  @IsString() productId!: string;
  @IsOptional() @IsString() @MaxLength(100) supplierSku?: string;
  @IsOptional() @IsString() @MaxLength(160) warehouseLocation?: string;
  @IsOptional() @IsInt() @Min(0) availableQuantity?: number | null;
  @IsNumber() @Min(0) purchasePrice!: number;
  @IsOptional() @IsIn(['KGS', 'USD', 'CNY']) currency?: string;
  @IsOptional() @IsInt() @Min(1) minOrderQuantity?: number;
  @IsOptional() @IsInt() @Min(0) leadTimeDays?: number | null;
}

export class CreateSupplierOffersDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => CreateSupplierOfferDto)
  offers!: CreateSupplierOfferDto[];
}

export class UpdateSupplierOfferDto {
  @IsOptional() @IsString() @MaxLength(100) supplierSku?: string | null;
  @IsOptional() @IsString() @MaxLength(160) warehouseLocation?: string | null;
  @IsOptional() @IsInt() @Min(0) availableQuantity?: number | null;
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsOptional() @IsIn(['KGS', 'USD', 'CNY']) currency?: string;
  @IsOptional() @IsInt() @Min(1) minOrderQuantity?: number;
  @IsOptional() @IsInt() @Min(0) leadTimeDays?: number | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class SupplierReceiptItemDto {
  @IsString() offerId!: string;
  @IsInt() @Min(1) quantity!: number;
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsOptional() @IsIn(['KGS', 'USD', 'CNY']) currency?: string;
}

export class CreateSupplierReceiptDto {
  @IsString() warehouseId!: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SupplierReceiptItemDto)
  items!: SupplierReceiptItemDto[];
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
