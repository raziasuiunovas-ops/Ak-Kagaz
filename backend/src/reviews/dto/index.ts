// @ts-nocheck
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  MinLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const ReviewMediaTypeDto = {
  IMAGE: 'IMAGE',
  VIDEO: 'VIDEO',
} as const;
export type ReviewMediaTypeDto = typeof ReviewMediaTypeDto[keyof typeof ReviewMediaTypeDto];

export class ReviewMediaDto {
  @IsEnum(ReviewMediaTypeDto)
  type: ReviewMediaTypeDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  key: string;
}

export class ReviewMediaUploadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  filename: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  contentType: string;

  @IsInt()
  @Min(1)
  size: number;
}

export class CreateProductReviewDto {
  @IsInt() @Min(1) @Max(5) rating: number;

  @IsString() @IsOptional() @MaxLength(120) title?: string;

  @IsString() @IsNotEmpty() @MinLength(10) @MaxLength(3000) comment: string;

  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => ReviewMediaDto)
  @IsOptional()
  media?: ReviewMediaDto[];
}

export class CreateReviewDto {
  @IsString() @IsOptional() productId?: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @IsOptional() title?: string;
  @IsString() @IsOptional() comment?: string;
  @IsString() @IsNotEmpty() authorName: string;
  @IsString() @IsOptional() source?: string;
}

export class UpdateReviewDto {
  @IsInt() @Min(1) @Max(5) @IsOptional() rating?: number;
  @IsString() @IsOptional() title?: string;
  @IsString() @IsOptional() comment?: string;
  @IsString() @IsOptional() authorName?: string;
  @IsString() @IsOptional() source?: string;
  @IsString() @IsOptional() moderationNotes?: string;
}

export class ApproveReviewDto {
  @IsString() @IsOptional() moderationNotes?: string;
}

export class RejectReviewDto {
  @IsString() @IsNotEmpty() moderationNotes: string;
}
