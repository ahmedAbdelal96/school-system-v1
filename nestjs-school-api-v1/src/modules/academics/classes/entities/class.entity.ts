import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ClassEntity {
  @ApiProperty({
    description: 'Class ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Class name (English)',
    example: 'Class 1-A',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Class name (Arabic)',
    example: 'الصف 1-أ',
  })
  nameAr?: string | null;

  @ApiProperty({
    description: 'Grade Level ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  gradeLevelId: string;

  @ApiPropertyOptional({
    description: 'Maximum number of students allowed',
    example: 35,
  })
  maxStudents?: number | null;

  @ApiPropertyOptional({
    description: 'Minimum number of students required',
    example: 10,
  })
  minStudents?: number | null;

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

export class ClassWithRelationsEntity extends ClassEntity {
  @ApiPropertyOptional({
    description: 'Grade level information',
  })
  gradeLevels?: {
    id: string;
    name: string;
    nameAr?: string | null;
    code: string;
  };

  @ApiPropertyOptional({
    description: 'Current student count',
    example: 25,
  })
  studentCount?: number;

  @ApiPropertyOptional({
    description: 'Number of subjects assigned to the class',
    example: 6,
  })
  subjectsCount?: number;
}

export class PaginatedClassesResponse {
  @ApiProperty({
    description: 'Array of classes',
    type: [ClassWithRelationsEntity],
  })
  data: ClassWithRelationsEntity[];

  @ApiProperty({
    description: 'Total number of classes matching the query',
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

export class ClassCapacityCheckEntity {
  @ApiProperty({
    description: 'Current number of students in the class',
    example: 25,
  })
  currentStudents: number;

  @ApiProperty({
    description: 'Maximum students allowed',
    example: 35,
  })
  maxStudents: number;

  @ApiProperty({
    description: 'Minimum students required',
    example: 10,
  })
  minStudents: number;

  @ApiProperty({
    description: 'Available slots',
    example: 10,
  })
  availableSlots: number;

  @ApiProperty({
    description: 'Whether the class is full',
    example: false,
  })
  isFull: boolean;

  @ApiProperty({
    description: 'Whether the class meets minimum requirement',
    example: true,
  })
  meetsMinimum: boolean;
}
