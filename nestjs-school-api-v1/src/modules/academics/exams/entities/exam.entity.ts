import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { ExamType } from '../dto/create-exam.dto';

/**
 * Exam Entity for API responses
 */
@Exclude()
export class ExamEntity {
  @Expose()
  @ApiProperty({
    description: 'Exam unique identifier',
    example: 'uuid-here',
  })
  id: string;

  @Expose()
  @ApiProperty({
    description: 'School ID',
    example: 'uuid-here',
  })
  schoolId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'School name',
    example: 'Al-Noor International School',
  })
  schoolName?: string;

  @Expose()
  @ApiProperty({
    description: 'Subject ID',
    example: 'uuid-here',
  })
  subjectId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Subject name',
    example: 'Mathematics',
  })
  subjectName?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Subject name in Arabic',
    example: 'الرياضيات',
  })
  subjectNameAr?: string;

  @Expose()
  @ApiProperty({
    description: 'Class ID',
    example: 'uuid-here',
  })
  classId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Class name',
    example: 'Grade 10 - A',
  })
  className?: string;

  @Expose()
  @ApiProperty({
    description: 'Academic Year ID',
    example: 'uuid-here',
  })
  academicYearId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Academic year name',
    example: '2024-2025',
  })
  academicYearName?: string;

  @Expose()
  @ApiProperty({
    description: 'Exam type',
    enum: ExamType,
    example: ExamType.MIDTERM,
  })
  examType: ExamType;

  @Expose()
  @ApiProperty({
    description: 'Exam name',
    example: 'Mathematics Midterm Exam',
  })
  name: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Exam name in Arabic',
    example: 'امتحان نصف الترم - الرياضيات',
  })
  nameAr?: string;

  @Expose()
  @ApiProperty({
    description: 'Exam date',
    example: '2025-12-15',
  })
  examDate: Date;

  @Expose()
  @ApiProperty({
    description: 'Exam start time',
    example: '09:00:00',
  })
  startTime: Date;

  @Expose()
  @ApiProperty({
    description: 'Exam end time',
    example: '11:00:00',
  })
  endTime: Date;

  @Expose()
  @ApiProperty({
    description: 'Exam duration in minutes',
    example: 120,
  })
  duration: number;

  @Expose()
  @ApiProperty({
    description: 'Total marks',
    example: 100,
  })
  totalMarks: number;

  @Expose()
  @ApiProperty({
    description: 'Passing marks',
    example: 50,
  })
  passingMarks: number;

  @Expose()
  @ApiPropertyOptional({
    description: 'Exam room',
    example: 'Room 101',
  })
  room?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Exam instructions',
    example: 'Please bring calculator and ID card',
  })
  instructions?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Grading Scale ID',
    example: 'uuid-here',
  })
  gradingScaleId?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Grading Scale name',
    example: 'Standard Grading System',
  })
  gradingScaleName?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Number of results recorded',
    example: 20,
  })
  resultsCount?: number;

  @Expose()
  @ApiPropertyOptional({
    description: 'Whether exam is upcoming (after current date)',
    example: true,
  })
  isUpcoming?: boolean;

  @Expose()
  @ApiProperty({
    description: 'Creation timestamp',
    example: '2025-11-10T18:00:00Z',
  })
  createdAt: Date;

  @Expose()
  @ApiProperty({
    description: 'Last update timestamp',
    example: '2025-11-10T18:00:00Z',
  })
  updatedAt: Date;

  constructor(partial: Partial<ExamEntity>) {
    Object.assign(this, partial);

    // Calculate isUpcoming
    if (this.examDate) {
      this.isUpcoming = new Date(this.examDate) > new Date();
    }
  }
}
