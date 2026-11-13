import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsNotEmpty, IsUUID, ValidateNested } from 'class-validator';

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
}
