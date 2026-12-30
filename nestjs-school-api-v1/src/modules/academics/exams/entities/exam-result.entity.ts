import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

/**
 * Exam Result Entity for API responses
 */
@Exclude()
export class ExamResultEntity {
  @Expose()
  @ApiProperty({
    description: 'Grade record ID',
    example: 'uuid-here',
  })
  id: string;

  @Expose()
  @ApiProperty({
    description: 'Exam ID',
    example: 'uuid-here',
  })
  examId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Exam title',
    example: 'Mathematics Midterm Exam',
  })
  examTitle?: string;

  @Expose()
  @ApiProperty({
    description: 'Student ID',
    example: 'uuid-here',
  })
  studentId: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Student name',
    example: 'Ali Ahmed',
  })
  studentName?: string;

  @Expose()
  @ApiProperty({
    description: 'Score obtained',
    example: 85.5,
  })
  score: number;

  @Expose()
  @ApiProperty({
    description: 'Total marks',
    example: 100,
  })
  totalMarks: number;

  @Expose()
  @ApiProperty({
    description: 'Percentage',
    example: 85.5,
  })
  percentage: number;

  @Expose()
  @ApiPropertyOptional({
    description:
      'Grade lifecycle status: draft → pending_approval → approved → published / rejected. Only published reaches families.',
    example: 'draft',
    enum: ['draft', 'pending_approval', 'approved', 'published', 'rejected'],
  })
  status?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Letter grade',
    example: 'A',
  })
  gradeLabel?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Letter grade in Arabic',
    example: 'أ',
  })
  gradeLabelAr?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'GPA value',
    example: 3.7,
  })
  gpaValue?: number;

  @Expose()
  @ApiProperty({
    description: 'Whether student passed',
    example: true,
  })
  passed: boolean;

  @Expose()
  @ApiPropertyOptional({
    description: 'Remarks or feedback',
    example: 'Good performance',
  })
  remarks?: string;

  @Expose()
  @ApiPropertyOptional({
    description: 'Remarks in Arabic',
    example: 'أداء جيد',
  })
  remarksAr?: string;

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

  constructor(partial: Partial<ExamResultEntity>) {
    Object.assign(this, partial);

    // Calculate percentage if score and totalMarks are available
    if (this.score !== undefined && this.totalMarks !== undefined && this.totalMarks > 0) {
      this.percentage = (this.score / this.totalMarks) * 100;
    }
  }
}

/**
 * Bulk Exam Results Response Entity
 */
@Exclude()
export class BulkExamResultsEntity {
  @Expose()
  @ApiProperty({
    description: 'Number of results successfully recorded',
    example: 25,
  })
  successCount: number;

  @Expose()
  @ApiProperty({
    description: 'Number of results that failed',
    example: 0,
  })
  failedCount: number;

  @Expose()
  @ApiProperty({
    description: 'Array of successful results',
    type: [ExamResultEntity],
  })
  results: ExamResultEntity[];

  @Expose()
  @ApiPropertyOptional({
    description: 'Array of errors for failed results',
    example: [],
  })
  errors?: Array<{ studentId: string; error: string }>;

  constructor(partial: Partial<BulkExamResultsEntity>) {
    Object.assign(this, partial);
  }
}
