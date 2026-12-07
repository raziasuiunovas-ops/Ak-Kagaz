import {
  IsBoolean,
  IsDateString,
  IsHexColor,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductPromotionDto {
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  promotionalPrice!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  nameRu!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  nameKy!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionRu?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descriptionKy?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  shortDescriptionRu?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  shortDescriptionKy?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  badgeText?: string;

  @IsOptional()
  @IsHexColor()
  badgeColor?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Type(() => Number)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  @Max(100000)
  sortOrder?: number;
}
