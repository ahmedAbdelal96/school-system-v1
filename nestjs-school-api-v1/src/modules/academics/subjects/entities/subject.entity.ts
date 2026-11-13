import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubjectEntity {
  @ApiProperty({
    description: 'Subject ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Subject name (English)',
    example: 'Mathematics',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Subject name (Arabic)',
    example: 'الرياضيات',
  })
  nameAr?: string | null;

  @ApiProperty({
    description: 'Unique subject code within school',
    example: 'MATH101',
  })
  code: string;

  @ApiPropertyOptional({
    description: 'Subject description',
    example: 'Core mathematics curriculum',
  })
  description?: string | null;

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
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  deletedBy?: string | null;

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

export class PaginationMeta {
  @ApiProperty({ description: 'Total number of items' })
  total: number;

  @ApiProperty({ description: 'Current page number' })
  page: number;

  @ApiProperty({ description: 'Items per page' })
  limit: number;

  @ApiProperty({ description: 'Total number of pages' })
  totalPages: number;

  @ApiProperty({ description: 'Whether there is a next page' })
  hasNextPage: boolean;

  @ApiProperty({ description: 'Whether there is a previous page' })
  hasPreviousPage: boolean;
}

export class PaginatedSubjectsResponse {
  @ApiProperty({
    description: 'Array of subjects',
    type: [SubjectEntity],
  })
  data: SubjectEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    type: PaginationMeta,
  })
  meta: PaginationMeta;
}
