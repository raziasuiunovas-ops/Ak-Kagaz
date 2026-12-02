// @ts-nocheck
import { IsString, IsNotEmpty, IsInt, Min, Max, IsOptional } from 'class-validator';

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
