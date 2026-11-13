import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateGradeLevelDto } from './create-grade-level.dto';
import { IsOptional, IsString, IsEnum } from 'class-validator';
import { $Enums } from '@prisma/client';

// Import type only for TypeScript typing
import type { StageType } from './create-grade-level.dto';

export class UpdateGradeLevelDto extends PartialType(CreateGradeLevelDto) {
  @ApiPropertyOptional({ description: 'Grade level description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Educational stage',
    example: 'Primary',
    enum: $Enums.StageType,
  })
  @IsOptional()
  @IsEnum($Enums.StageType)
  stage?: StageType;
}
