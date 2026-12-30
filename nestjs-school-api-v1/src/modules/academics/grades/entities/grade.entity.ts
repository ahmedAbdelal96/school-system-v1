import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeEntity {
  @ApiProperty({ description: 'Grade ID (UUID v4)' })
  id: string;

  @ApiPropertyOptional({
    description: 'Student ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId?: string | null;

  @ApiPropertyOptional({
    description: 'Subject ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  subjectId?: string | null;

  @ApiPropertyOptional({
    description: 'Class ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  classId?: string | null;

  @ApiPropertyOptional({
    description: 'Exam ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  examId?: string | null;

  @ApiPropertyOptional({
    description: 'Academic Year ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  academicYearId?: string | null;

  @ApiPropertyOptional({
    description: 'Teacher ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId?: string | null;

  @ApiPropertyOptional({
    description: 'Grading Scale ID (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  gradingScaleId?: string | null;

  @ApiPropertyOptional({
    description: 'Grade type (e.g., Midterm, Final, Quiz)',
    example: 'Midterm Exam',
  })
  gradeType?: string | null;

  @ApiPropertyOptional({
    description: 'Grade type in Arabic',
    example: 'امتحان منتصف الفصل',
  })
  gradeTypeAr?: string | null;

  @ApiPropertyOptional({
    description: 'Student score',
    example: 85.5,
    minimum: 0,
  })
  score?: number | null;

  @ApiPropertyOptional({
    description: 'Maximum score possible',
    example: 100,
    minimum: 0,
  })
  maxScore?: number | null;

  @ApiPropertyOptional({
    description: 'Grade label (A+, B, etc.)',
    example: 'A',
  })
  gradeLabel?: string | null;

  @ApiPropertyOptional({
    description: 'Grade label in Arabic',
    example: 'ممتاز',
  })
  gradeLabelAr?: string | null;

  @ApiPropertyOptional({
    description: 'GPA value (0-4.0)',
    example: 3.7,
    minimum: 0,
    maximum: 4,
  })
  gpaValue?: number | null;

  @ApiPropertyOptional({
    description: 'Additional remarks',
    example: 'Excellent performance',
  })
  remarks?: string | null;

  @ApiPropertyOptional({
    description: 'Remarks in Arabic',
    example: 'أداء ممتاز',
  })
  remarksAr?: string | null;

  @ApiPropertyOptional({
    description:
      'Grade status: draft (born, family-invisible) → pending_approval → approved → published (family-visible) / rejected',
    example: 'draft',
    enum: ['draft', 'pending_approval', 'approved', 'published', 'rejected'],
  })
  status?: string | null;

  @ApiPropertyOptional({
    description: 'User ID of the person who approved the grade (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  approvedBy?: string | null;

  @ApiPropertyOptional({
    description: 'Timestamp when the grade was approved',
    example: '2024-01-05T10:30:00Z',
  })
  approvedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'User ID of the person who published the grade (UUID v4)',
  })
  publishedBy?: string | null;

  @ApiPropertyOptional({
    description: 'Timestamp when the grade was published to the family',
    example: '2024-01-06T10:30:00Z',
  })
  publishedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Reason for rejection if status is rejected',
    example: 'Score exceeds maximum threshold',
  })
  rejectionReason?: string | null;

  @ApiPropertyOptional({
    description: 'Whether the grade is locked from further edits',
    example: false,
  })
  isLocked?: boolean | null;

  @ApiPropertyOptional({
    description: 'Timestamp when the grade was locked',
    example: '2024-01-05T10:30:00Z',
  })
  lockedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'User ID who locked the grade (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  lockedBy?: string | null;

  @ApiPropertyOptional({
    description: 'Soft delete flag indicating if the grade is deleted',
    example: false,
  })
  isDeleted?: boolean | null;

  @ApiPropertyOptional({
    description: 'Timestamp when the grade was deleted',
    example: '2024-01-05T10:30:00Z',
  })
  deletedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'User ID who deleted the grade (UUID v4)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  deletedBy?: string | null;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-01-05T10:30:00Z',
  })
  createdAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-01-05T10:30:00Z',
  })
  updatedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Student full name',
    example: 'Ahmed Hassan',
  })
  studentName?: string | null;

  @ApiPropertyOptional({
    description: 'Student full name in Arabic',
    example: 'أحمد حسن',
  })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ description: 'Student code within the school' })
  studentCode?: string | null;

  @ApiPropertyOptional({
    description: 'Subject name',
    example: 'Mathematics',
  })
  subjectName?: string | null;

  @ApiPropertyOptional({
    description: 'Subject name in Arabic',
    example: 'الرياضيات',
  })
  subjectNameAr?: string | null;

  @ApiPropertyOptional({
    description: 'Class name',
    example: 'Grade 5 - A',
  })
  className?: string | null;

  @ApiPropertyOptional({
    description: 'Class name in Arabic',
    example: 'الصف الخامس - أ',
  })
  classNameAr?: string | null;

  @ApiPropertyOptional({
    description: 'Teacher full name',
    example: 'Mona Adel',
  })
  teacherName?: string | null;

  @ApiPropertyOptional({
    description: 'Teacher full name in Arabic',
    example: 'منى عادل',
  })
  teacherNameAr?: string | null;

  constructor(partial?: Partial<GradeEntity>) {
    if (partial) {
      Object.assign(this, partial);
    }
  }
}
