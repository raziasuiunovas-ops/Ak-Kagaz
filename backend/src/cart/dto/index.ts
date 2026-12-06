// @ts-nocheck
import { IsString, IsNotEmpty, IsInt, IsOptional, IsObject, Min } from 'class-validator';

export class AddToCartDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsString()
  @IsOptional()
  variantId?: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class UpdateCartItemDto {
  @IsInt()
  @Min(1)
  quantity: number;
}

export class AddBundleToCartDto {
  @IsString()
  @IsNotEmpty()
  bundleId: string;

  @IsOptional()
  @IsObject()
  customQuantities?: Record<string, number>;
}

