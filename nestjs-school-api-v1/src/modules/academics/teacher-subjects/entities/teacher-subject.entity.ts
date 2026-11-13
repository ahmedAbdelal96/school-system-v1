import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TeacherSubjectEntity {
  @ApiProperty({
    description: 'Teacher Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Teacher ID (User ID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  teacherId: string;

  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  subjectId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Qualification level for this subject',
    example: 'Masters Degree',
  })
  qualificationLevel?: string | null;

  @ApiPropertyOptional({
    description: 'Years of experience teaching this subject',
    example: 5,
  })
  yearsOfExperience?: number | null;

  @ApiPropertyOptional({
    description: 'Additional notes',
    example: 'Specialized in advanced calculus',
  })
  notes?: string | null;

  @ApiProperty({
    description: 'Whether this specialization is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Soft delete flag',
    example: false,
  })
  isDeleted: boolean;

  @ApiPropertyOptional({
    description: 'Deletion timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  deletedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'ID of user who deleted this record',
  })
  deletedBy?: string | null;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  updatedAt: Date;
}

export class TeacherSubjectWithRelations extends TeacherSubjectEntity {
  @ApiPropertyOptional({
    description: 'Teacher information',
  })
  users?: {
    id: string;
    fullName: string;
    email: string | null;
  };

  @ApiPropertyOptional({
    description: 'Subject information',
  })
  subjects?: {
    id: string;
    name: string;
    nameAr: string | null;
    code: string;
  };

  @ApiPropertyOptional({
    description: 'School information',
  })
  schools?: {
    id: string;
    name: string;
    nameAr: string | null;
  };
}

export class PaginatedTeacherSubjectsResponse {
  @ApiProperty({
    description: 'Array of teacher subjects',
    type: [TeacherSubjectWithRelations],
  })
  data: TeacherSubjectWithRelations[];

  @ApiProperty({
    description: 'Total number of records',
    example: 100,
  })
  total: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of records per page',
    example: 10,
  })
  limit: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 10,
  })
  totalPages: number;
}
