import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ClassSubjectEntity {
  @ApiProperty({
    description: 'Class Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  classId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  subjectId: string;

  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId: string;

  @ApiPropertyOptional({
    description: 'Academic year ID of the dated teaching assignment (null = legacy undated)',
    nullable: true,
  })
  academicYearId?: string | null;

  @ApiPropertyOptional({
    description: 'Term ID (null = year-wide assignment)',
    nullable: true,
  })
  termId?: string | null;

  @ApiPropertyOptional({
    description: 'Assigned weekly periods',
    nullable: true,
  })
  weeklyPeriods?: number | null;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-01T00:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-01-15T10:00:00Z',
  })
  updatedAt: Date;
}

export class ClassSubjectWithRelationsEntity extends ClassSubjectEntity {
  @ApiPropertyOptional({
    description: 'Class information',
  })
  classes?: {
    id: string;
    name: string;
    nameAr?: string | null;
  };

  @ApiPropertyOptional({
    description: 'Subject information',
  })
  subjects?: {
    id: string;
    name: string;
    nameAr?: string | null;
    code: string;
  };

  @ApiPropertyOptional({
    description: 'Teacher information',
  })
  users?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email: string | null;
  };
}

export class PaginatedClassSubjectsResponse {
  @ApiProperty({
    description: 'Array of class subjects',
    type: [ClassSubjectWithRelationsEntity],
  })
  data: ClassSubjectWithRelationsEntity[];

  @ApiProperty({
    description: 'Total number of class subjects matching the query',
    example: 42,
  })
  total: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Items per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 5,
  })
  totalPages: number;
}

export class BulkAssignResultEntity {
  @ApiProperty({
    description: 'Number of subjects successfully assigned',
    example: 5,
  })
  successCount: number;

  @ApiProperty({
    description: 'Array of successfully created class subjects',
    type: [ClassSubjectWithRelationsEntity],
  })
  created: ClassSubjectWithRelationsEntity[];

  @ApiProperty({
    description: 'Array of assignments that were skipped (already exist)',
    type: 'array',
  })
  skipped: Array<{
    subjectId: string;
    teacherId: string;
    reason: string;
  }>;
}
