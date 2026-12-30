import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Country-template apply DTO (تطبيق قالب بلد). schoolId never comes
 * from the body. Stages/grades/subjects/feeTypes arrive edited by the
 * admin; omitted parts fall back to the template's starter data.
 */

export class ApplyTemplateYearDto {
  @ApiProperty({ example: '2026/2027' })
  @IsString()
  @MaxLength(50)
  name: string;

  @ApiProperty({ example: '2026/2027' })
  @IsString()
  @MaxLength(50)
  nameAr: string;

  @ApiProperty({ example: '2026-09-01' })
  @IsISO8601()
  startDate: string;

  @ApiProperty({ example: '2027-06-30' })
  @IsISO8601()
  endDate: string;
}

export class ApplyTemplateGradeDto {
  @ApiProperty({ example: 'الصف الأول الابتدائي' })
  @IsString()
  @MaxLength(100)
  nameAr: string;

  @ApiProperty({ example: 2, description: 'Number of sections (شعب) to create' })
  @IsInt()
  @Min(1)
  @Max(20)
  sections: number;
}

export class ApplyTemplateStageDto {
  @ApiProperty({ example: 'الابتدائية' })
  @IsString()
  @MaxLength(100)
  nameAr: string;

  @ApiProperty({ type: [ApplyTemplateGradeDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ApplyTemplateGradeDto)
  grades: ApplyTemplateGradeDto[];
}

export class ApplyTemplateFeeTypeDto {
  @ApiProperty({ example: 'الرسوم الدراسية' })
  @IsString()
  @MaxLength(100)
  nameAr: string;

  @ApiProperty({ example: 10000 })
  @IsNumber()
  @Min(0)
  amount: number;
}

export class ApplyCountryTemplateDto {
  @ApiProperty({ enum: ['EG', 'SA', 'GULF'] })
  @IsIn(['EG', 'SA', 'GULF'])
  templateCode: 'EG' | 'SA' | 'GULF';

  @ApiProperty({ type: ApplyTemplateYearDto })
  @ValidateNested()
  @Type(() => ApplyTemplateYearDto)
  year: ApplyTemplateYearDto;

  @ApiProperty({ type: [ApplyTemplateStageDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ApplyTemplateStageDto)
  stages: ApplyTemplateStageDto[];

  @ApiPropertyOptional({ type: [String], description: 'Defaults to template subjects' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  subjects?: string[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  applyDayStructure?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  applyAssessment?: boolean;

  @ApiPropertyOptional({
    type: [ApplyTemplateFeeTypeDto],
    description: 'Fee structures to create with amounts; omitted = none created',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ApplyTemplateFeeTypeDto)
  feeTypes?: ApplyTemplateFeeTypeDto[];
}
