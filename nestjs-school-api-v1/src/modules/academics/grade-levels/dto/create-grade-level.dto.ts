import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, IsEnum } from 'class-validator';
import { $Enums } from '@prisma/client';

// Type alias for StageType from Prisma
export type StageType = $Enums.StageType;

export class CreateGradeLevelDto {
  @ApiProperty({
    description: 'School ID that owns the grade level',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  schoolId: string;

  @ApiProperty({ description: 'Grade level name (English)', example: 'Grade 1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Grade level name (Arabic)', example: 'الصف الأول' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nameAr?: string;

  @ApiProperty({ description: 'Unique code per school', example: 'GRD-1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code: string;

  @ApiPropertyOptional({
    description: 'Educational stage',
    example: 'Primary',
    enum: $Enums.StageType,
  })
  @IsOptional()
  @IsEnum($Enums.StageType)
  stage?: StageType;

  @ApiPropertyOptional({ description: 'Additional description for the grade level' })
  @IsOptional()
  @IsString()
  description?: string;
}
