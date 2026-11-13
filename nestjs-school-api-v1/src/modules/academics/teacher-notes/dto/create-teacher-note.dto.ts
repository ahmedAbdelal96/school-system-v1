import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, IsBoolean, IsDateString, MaxLength } from 'class-validator';

export class CreateTeacherNoteDto {
  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  studentId: string;

  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  teacherId: string;

  @ApiProperty({
    description: 'Note content',
    example:
      'Student shows excellent progress in mathematics but needs improvement in problem-solving speed.',
  })
  @IsString()
  note: string;

  @ApiPropertyOptional({
    description: 'Whether the note is private (only visible to teachers)',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean = true;

  @ApiPropertyOptional({
    description: 'Note date',
    example: '2024-11-17',
  })
  @IsOptional()
  @IsDateString()
  date?: string;
}
