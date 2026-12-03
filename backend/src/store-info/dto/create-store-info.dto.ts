import { IsString, IsOptional, IsBoolean, IsNumber } from 'class-validator';

export class CreateStoreInfoDto {
  @IsString()
  key!: string;

  @IsString()
  titleRu!: string;

  @IsString()
  titleKy!: string;

  @IsString()
  descriptionRu!: string;

  @IsString()
  descriptionKy!: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  workingHours?: string;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsNumber()
  @IsOptional()
  latitude?: number;

  @IsNumber()
  @IsOptional()
  longitude?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
