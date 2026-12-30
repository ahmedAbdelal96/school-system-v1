import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

class SubjectTeacherAssignment {
  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({
    description: 'Teacher ID (User ID with TEACHER role)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Assigned weekly periods; omitted = grade curriculum default',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  weeklyPeriods?: number | null;

  @ApiPropertyOptional({ description: 'Assistant teacher user IDs', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  assistantTeacherIds?: string[];
}

export class BulkAssignSubjectsDto {
  @ApiProperty({
    description: 'Class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  classId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  schoolId: string;

  @ApiProperty({
    description: 'Array of subject-teacher assignments',
    type: [SubjectTeacherAssignment],
    example: [
      { subjectId: 'subject-uuid-1', teacherId: 'teacher-uuid-1' },
      { subjectId: 'subject-uuid-2', teacherId: 'teacher-uuid-2' },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubjectTeacherAssignment)
  @ArrayMinSize(1)
  assignments: SubjectTeacherAssignment[];

  @ApiPropertyOptional({
    description: 'Academic year ID; omitted = the school current active year (dated assignment)',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Term ID; omitted/null = year-wide assignments' })
  @IsOptional()
  @IsUUID()
  termId?: string | null;
}
