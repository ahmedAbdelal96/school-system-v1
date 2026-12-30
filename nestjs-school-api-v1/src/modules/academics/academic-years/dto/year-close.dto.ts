import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * Year-close DTOs (إغلاق سنة وترحيل). schoolId never comes from the
 * body: it always comes from the authenticated school context.
 * Shapes follow the frontend contract literally.
 */

export class CloseTermDto {
  @ApiProperty({ example: 'Term 1' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'الترم الأول' })
  @IsString()
  @MaxLength(100)
  nameAr: string;

  @ApiProperty({ example: '2027-09-01' })
  @IsISO8601()
  startDate: string;

  @ApiProperty({ example: '2028-01-31' })
  @IsISO8601()
  endDate: string;
}

export class CloseTargetYearDto {
  @ApiProperty({ example: '2027/2028' })
  @IsString()
  @MaxLength(50)
  name: string;

  @ApiProperty({ example: '2027/2028' })
  @IsString()
  @MaxLength(50)
  nameAr: string;

  @ApiProperty({ example: '2027-09-01' })
  @IsISO8601()
  startDate: string;

  @ApiProperty({ example: '2028-06-30' })
  @IsISO8601()
  endDate: string;

  @ApiProperty({ type: [CloseTermDto] })
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CloseTermDto)
  terms: CloseTermDto[];
}

export class CloseExceptionDto {
  @ApiProperty()
  @IsUUID()
  studentId: string;

  @ApiProperty({ enum: ['promote', 'secondRound', 'repeat', 'graduate'] })
  @IsIn(['promote', 'secondRound', 'repeat', 'graduate'])
  decision: 'promote' | 'secondRound' | 'repeat' | 'graduate';

  @ApiProperty({ example: 'قرار مجلس إدارة المدرسة بتاريخ...' })
  @IsString()
  @MaxLength(500)
  reasonAr: string;
}

export class CloseCopyDto {
  @ApiPropertyOptional({ description: 'Copy grade curriculum to the new year' })
  @IsOptional()
  @IsBoolean()
  curriculum?: boolean;

  @ApiPropertyOptional({ description: 'Copy teaching assignments to the new year' })
  @IsOptional()
  @IsBoolean()
  assignments?: boolean;

  @ApiPropertyOptional({ description: 'Copy published timetables as new drafts' })
  @IsOptional()
  @IsBoolean()
  timetableDraft?: boolean;

  @ApiPropertyOptional({ description: 'Copy fee structures to the new year' })
  @IsOptional()
  @IsBoolean()
  feeStructure?: boolean;
}

export class CloseAcademicYearDto {
  @ApiPropertyOptional({ type: CloseTargetYearDto, description: 'Create the target year' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CloseTargetYearDto)
  targetYear?: CloseTargetYearDto;

  @ApiPropertyOptional({ description: 'Or close into an existing target year' })
  @IsOptional()
  @IsUUID()
  targetYearId?: string;

  @ApiPropertyOptional({ type: [CloseExceptionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => CloseExceptionDto)
  exceptions?: CloseExceptionDto[];

  @ApiPropertyOptional({ type: CloseCopyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CloseCopyDto)
  copy?: CloseCopyDto;

  @ApiPropertyOptional({
    description: 'Explicit documented confirmation to close despite incomplete/unpublished results',
  })
  @IsOptional()
  @IsBoolean()
  confirmIncomplete?: boolean;
}
