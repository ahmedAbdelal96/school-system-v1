import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TeacherEntity {
  @ApiProperty({
    description: 'Teacher ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  userId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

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

/**
 * Response for creating teacher with user (includes generated password)
 */
export class TeacherWithPasswordResponse {
  @ApiProperty({ description: 'Created teacher data' })
  teacher: TeacherEntity;

  @ApiPropertyOptional({
    description: 'Generated password (only returned when auto-generated)',
    example: 'Kx7mL2pQ',
  })
  generatedPassword?: string;
}

export class TeacherWithUserEntity extends TeacherEntity {
  @ApiPropertyOptional({
    description: 'User information',
  })
  users?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email: string | null;
    phone?: string | null;
    avatar?: string | null;
  };
}

export class PaginatedTeachersResponse {
  @ApiProperty({
    description: 'Array of teachers',
    type: [TeacherWithUserEntity],
  })
  data: TeacherWithUserEntity[];

  @ApiProperty({
    description: 'Total number of teachers matching the query',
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
