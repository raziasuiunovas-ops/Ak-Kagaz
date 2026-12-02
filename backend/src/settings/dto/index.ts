import { IsString, IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { SettingType } from '@prisma/client';

export class UpdateSettingDto {
  @IsString()
  value!: string;
}

export class CreateSettingDto {
  @IsString()
  key!: string;

  @IsString()
  value!: string;

  @IsEnum(SettingType)
  type!: SettingType;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;
}

export class BulkUpdateSettingsDto {
  settings!: { key: string; value: string }[];
}
