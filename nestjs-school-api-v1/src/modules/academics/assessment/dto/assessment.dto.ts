import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/**
 * DTOs for assessment policies, grade matrix, results, certificates
 * and control (كنترول). schoolId is never taken from the body: it
 * always comes from the authenticated school context (CurrentSchool).
 * Shapes follow the frontend contract literally.
 */

export class PolicyComponentDto {
  @ApiPropertyOptional({ description: 'Existing component id (on update)' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ description: 'Component name', example: 'Coursework' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Component name in Arabic', example: 'أعمال السنة' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nameAr?: string;

  @ApiProperty({ description: 'Maximum score (الدرجة العظمى)', example: 40 })
  @IsNumber()
  @Min(0)
  maxScore: number;

  @ApiPropertyOptional({ description: 'Weight multiplier (الوزن)', example: 1, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @ApiPropertyOptional({ description: 'Display order', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({
    description: 'Where scores normally flow from',
    enum: ['manual', 'exam', 'homework'],
    default: 'manual',
  })
  @IsOptional()
  @IsIn(['manual', 'exam', 'homework'])
  sourceType?: string;
}

export class PolicyBandDto {
  @ApiPropertyOptional({ description: 'Existing band id (on update)' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ description: 'Band label in Arabic', example: 'ممتاز' })
  @IsString()
  @MaxLength(50)
  labelAr: string;

  @ApiProperty({ description: 'Minimum percent', example: 85 })
  @IsNumber()
  @Min(0)
  @Max(100)
  minPercent: number;

  @ApiProperty({ description: 'Maximum percent', example: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  maxPercent: number;
}

export class CreatePolicyDto {
  @ApiPropertyOptional({ description: 'Policy name' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Term ID' })
  @IsUUID()
  termId: string;

  @ApiProperty({ description: 'Grade level ID (الصف)' })
  @IsUUID()
  gradeLevelId: string;

  @ApiPropertyOptional({ description: 'Pass percent (حد النجاح %)', example: 50, default: 50 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  passPercent?: number;

  @ApiPropertyOptional({
    description: 'Max failed subjects for second round (دور ثانٍ)',
    example: 2,
    default: 2,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  secondRoundMaxFailed?: number;

  @ApiProperty({ description: 'Policy components (المكونات)', type: [PolicyComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PolicyComponentDto)
  components: PolicyComponentDto[];

  @ApiProperty({ description: 'Grade bands (التقديرات)', type: [PolicyBandDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PolicyBandDto)
  bands: PolicyBandDto[];
}

export class UpdatePolicyDto extends CreatePolicyDto {}

export class QueryPoliciesDto {
  @ApiPropertyOptional({ description: 'Academic year ID' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Term ID' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({ description: 'Grade level ID' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;
}

export class CopyPolicyDto {
  @ApiProperty({ description: 'Target academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Target term ID' })
  @IsUUID()
  termId: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @IsUUID()
  gradeLevelId: string;
}

export class FromTemplateDto extends CopyPolicyDto {
  @ApiProperty({ description: 'Template key', example: 'egypt-term' })
  @IsString()
  @MaxLength(50)
  templateKey: string;
}

export class MatrixQueryDto {
  @ApiProperty({ description: 'Class (section) ID' })
  @IsUUID()
  classId: string;

  @ApiProperty({ description: 'Subject ID' })
  @IsUUID()
  subjectId: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Term ID' })
  @IsUUID()
  termId: string;
}

export class MatrixEntryDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ description: 'Policy component ID' })
  @IsUUID()
  componentId: string;

  @ApiProperty({
    description: 'Score, or null to clear the recording (غير مرصود، ليس صفرًا)',
    nullable: true,
    example: 35,
  })
  @ValidateIf((entry) => entry.score !== null && entry.score !== undefined)
  @IsNumber()
  @Min(0)
  score: number | null;

  @ApiPropertyOptional({ description: 'Absent (غائب): recorded zero', default: false })
  @IsOptional()
  @IsBoolean()
  isAbsent?: boolean;
}

export class SaveMatrixDto extends MatrixQueryDto {
  @ApiProperty({ description: 'Grade entries', type: [MatrixEntryDto] })
  @IsArray()
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => MatrixEntryDto)
  entries: MatrixEntryDto[];
}

export class SubmitMatrixDto extends MatrixQueryDto {
  @ApiPropertyOptional({
    description: 'Submit despite missing grades (explicit admin/teacher choice)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

export class BulkWorkflowDto {
  @ApiProperty({ description: 'Class (section) ID' })
  @IsUUID()
  classId: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Term ID' })
  @IsUUID()
  termId: string;

  @ApiPropertyOptional({ description: 'Limit to one subject' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

export class ResultsQueryDto {
  @ApiProperty({ description: 'Class (section) ID' })
  @IsUUID()
  classId: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Term ID' })
  @IsUUID()
  termId: string;
}

export class PublishCertificatesDto extends ResultsQueryDto {}

export class CreateControlBatchDto {
  @ApiPropertyOptional({ description: 'Linked exam ID' })
  @IsOptional()
  @IsUUID()
  examId?: string;

  @ApiProperty({ description: 'Class (section) ID' })
  @IsUUID()
  classId: string;

  @ApiProperty({ description: 'Subject ID' })
  @IsUUID()
  subjectId: string;

  @ApiProperty({ description: 'Academic year ID' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Term ID' })
  @IsUUID()
  termId: string;

  @ApiProperty({ description: 'Policy component ID' })
  @IsUUID()
  componentId: string;

  @ApiPropertyOptional({ description: 'Grace allowance in marks (رأفة)', example: 2, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  graceMax?: number;

  @ApiPropertyOptional({ description: 'Alias of graceMax accepted from older clients' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxGrace?: number;
}

export class QueryControlBatchesDto {
  @ApiPropertyOptional({ description: 'Class (section) ID' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Academic year ID' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Term ID' })
  @IsOptional()
  @IsUUID()
  termId?: string;
}

export class ControlScoreDto {
  @ApiProperty({ description: 'Score', example: 45 })
  @IsNumber()
  @Min(0)
  score: number;
}

export class ResolveControlEntryDto extends ControlScoreDto {
  @ApiProperty({ description: 'Why this score was chosen (ملاحظة الحسم)' })
  @IsString()
  @MaxLength(500)
  note: string;
}
