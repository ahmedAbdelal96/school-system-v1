import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsBoolean,
  IsNumber,
  Min,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { MaterialType } from '../../../../shared/constants/material-types.enum';

export class CreateSubjectMaterialDto {
  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  subjectId: string;

  // Derived server-side from the authenticated teacher; accepted (and
  // ignored) only for backward compatibility with older clients.
  @ApiPropertyOptional({
    description: 'Teacher ID (ignored; derived from the authenticated teacher)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiProperty({
    description: 'Material title',
    example: 'Introduction to Algebra',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  title: string;

  @ApiPropertyOptional({
    description: 'Material title in Arabic',
    example: 'مقدمة في الجبر',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  titleAr?: string;

  @ApiPropertyOptional({
    description: 'Material description',
    example: 'Comprehensive guide to basic algebraic concepts',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiProperty({
    description: 'Material type',
    enum: MaterialType,
    example: MaterialType.PDF,
  })
  @IsEnum(MaterialType)
  materialType: MaterialType;

  @ApiPropertyOptional({
    description: 'File URL for uploaded materials',
    example: '/uploads/materials/algebra-guide.pdf',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  fileUrl?: string;

  @ApiPropertyOptional({
    description: 'External URL for links',
    example: 'https://youtube.com/watch?v=example',
  })
  @IsOptional()
  @IsUrl()
  @Transform(({ value }) => value?.trim())
  externalUrl?: string;

  @ApiPropertyOptional({
    description: 'File size in bytes',
    example: 2048576,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  fileSize?: number;

  @ApiPropertyOptional({
    description: 'Whether the material is visible to students',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean = true;
}
