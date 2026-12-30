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
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * DTOs for grade curriculum (منهج صف) and teaching assignments
 * (إسناد تدريس). schoolId is never taken from the body: it always comes
 * from the authenticated school context (CurrentSchool).
 */

export class CurriculumItemDto {
  @ApiProperty({ description: 'Subject ID' })
  @IsUUID()
  subjectId: string;

  @ApiProperty({ description: 'Weekly periods for this subject in this grade', example: 5 })
  @IsInt()
  @Min(0)
  @Max(60)
  weeklyPeriods: number;

  @ApiPropertyOptional({ description: 'Subject weight/coefficient (معامل المادة)', example: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number | null;

  @ApiPropertyOptional({ description: 'Maximum score (الدرجة العظمى)', example: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxScore?: number | null;

  @ApiPropertyOptional({ description: 'Pass mark (حد النجاح)', example: 50 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  passMark?: number | null;

  @ApiPropertyOptional({
    description: 'true = داخل المجموع, false = خارج المجموع',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  countsInTotal?: boolean;

  @ApiPropertyOptional({ description: 'Elective subject (مادة اختيارية)', default: false })
  @IsOptional()
  @IsBoolean()
  isElective?: boolean;

  @ApiPropertyOptional({ description: 'Display order in lists/reports', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class CreateCurriculumDto extends CurriculumItemDto {
  @ApiProperty({ description: 'Grade level ID (الصف)' })
  @IsUUID()
  gradeLevelId: string;

  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;
}

export class UpdateCurriculumDto {
  @ApiPropertyOptional({ description: 'Weekly periods', example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  weeklyPeriods?: number;

  @ApiPropertyOptional({ description: 'Subject weight/coefficient' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number | null;

  @ApiPropertyOptional({ description: 'Maximum score' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxScore?: number | null;

  @ApiPropertyOptional({ description: 'Pass mark' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  passMark?: number | null;

  @ApiPropertyOptional({ description: 'داخل/خارج المجموع' })
  @IsOptional()
  @IsBoolean()
  countsInTotal?: boolean;

  @ApiPropertyOptional({ description: 'Elective subject' })
  @IsOptional()
  @IsBoolean()
  isElective?: boolean;

  @ApiPropertyOptional({ description: 'Display order' })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class BulkSaveCurriculumDto {
  @ApiProperty({ description: 'Grade level ID (الصف)' })
  @IsUUID()
  gradeLevelId: string;

  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ description: 'Full curriculum rows to upsert', type: [CurriculumItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CurriculumItemDto)
  items: CurriculumItemDto[];

  @ApiPropertyOptional({
    description:
      'When true, curriculum rows for this grade/year whose subject is not in items are deleted',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  removeMissing?: boolean;
}

export class CopyCurriculumDto {
  @ApiProperty({ description: 'Source grade level ID' })
  @IsUUID()
  sourceGradeLevelId: string;

  @ApiProperty({ description: 'Source academic year ID' })
  @IsUUID()
  sourceAcademicYearId: string;

  @ApiProperty({ description: 'Target grade level ID' })
  @IsUUID()
  targetGradeLevelId: string;

  @ApiProperty({ description: 'Target academic year ID' })
  @IsUUID()
  targetAcademicYearId: string;

  @ApiPropertyOptional({
    description:
      'preview = report conflicts, write nothing; skip = create missing only; overwrite = update existing rows too',
    enum: ['preview', 'skip', 'overwrite'],
    default: 'skip',
  })
  @IsOptional()
  @IsIn(['preview', 'skip', 'overwrite'])
  mode?: 'preview' | 'skip' | 'overwrite';
}

export class QueryCurriculumDto {
  @ApiProperty({ description: 'Grade level ID (الصف)' })
  @IsUUID()
  gradeLevelId: string;

  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;
}

export class AssignmentCellDto {
  @ApiProperty({ description: 'Class/section ID (الشعبة)' })
  @IsUUID()
  classId: string;

  @ApiProperty({ description: 'Subject ID (المادة)' })
  @IsUUID()
  subjectId: string;

  @ApiProperty({
    description:
      'Primary teacher user ID, or null to remove the assignment in this year/term scope',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  teacherId: string | null;

  @ApiPropertyOptional({
    description:
      'Assigned weekly periods; omitted = default from the grade curriculum (or keep existing)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  weeklyPeriods?: number | null;

  @ApiPropertyOptional({
    description: 'Assistant teacher user IDs (معلمون مساعدون); omitted = keep existing',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  assistantTeacherIds?: string[];
}

export class BulkSaveAssignmentsDto {
  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;

  @ApiPropertyOptional({
    description: 'Term ID; omitted/null = year-wide assignments (طوال السنة)',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiPropertyOptional({
    description:
      'Weekly-load warning threshold override; omitted = school setting maxTeacherWeeklyPeriods',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  maxWeeklyPeriods?: number;

  @ApiProperty({ description: 'Matrix cells to save', type: [AssignmentCellDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => AssignmentCellDto)
  assignments: AssignmentCellDto[];
}

export class QueryMatrixDto {
  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;

  @ApiPropertyOptional({ description: 'Term ID; omitted = year-wide view', nullable: true })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiPropertyOptional({ description: 'Limit the matrix to one grade level' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;
}

export class QueryWorkloadDto {
  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;

  @ApiPropertyOptional({ description: 'Term ID; omitted = year-wide view', nullable: true })
  @IsOptional()
  @IsUUID()
  termId?: string | null;

  @ApiPropertyOptional({ description: 'Weekly-load warning threshold override' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(80)
  maxWeeklyPeriods?: number;
}

export class QueryCompletenessDto {
  @ApiProperty({ description: 'Academic year ID (السنة الدراسية)' })
  @IsUUID()
  academicYearId: string;

  @ApiPropertyOptional({
    description:
      'Term ID; when given, scheduled periods count entries of that term plus year-wide (no-term) entries. When omitted, only year-wide entries count.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  termId?: string | null;
}
