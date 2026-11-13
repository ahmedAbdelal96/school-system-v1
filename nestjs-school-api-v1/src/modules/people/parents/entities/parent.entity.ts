import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ParentEntity {
  @ApiProperty({
    description: 'Parent ID',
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

  @ApiPropertyOptional({
    description: 'Relationship type',
    example: 'Father',
  })
  relationship?: string | null;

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
  constructor(partial: Partial<ParentEntity>) {
    Object.assign(this, partial);
  }
}

export class ParentWithUserEntity extends ParentEntity {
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
  } | null;

  constructor(partial: Partial<ParentWithUserEntity>) {
    super(partial);
    Object.assign(this, partial);
  }
}

/**
 * Response for creating parent with user (includes generated password)
 */
export class ParentWithPasswordResponse {
  @ApiProperty({ description: 'Created parent data' })
  parent: ParentWithUserEntity;

  @ApiPropertyOptional({
    description: 'Generated password (only returned when auto-generated)',
    example: 'Kx7mL2pQ',
  })
  generatedPassword?: string;
}

export class ParentWithStudentsEntity extends ParentWithUserEntity {
  @ApiPropertyOptional({
    description: 'Linked students',
    type: 'array',
  })
  students?: Array<{
    id: string;
    fullName: string;
    relationship?: string;
  }>;
}

export class PaginatedParentsResponse {
  @ApiProperty({
    description: 'Array of parents',
    type: [ParentWithUserEntity],
  })
  data: ParentWithUserEntity[];

  @ApiProperty({
    description: 'Total number of parents matching the query',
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

export class ParentStudentLinkEntity {
  @ApiProperty({
    description: 'Link ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Parent ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  parentId: string;

  @ApiProperty({
    description: 'Student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  studentId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Relationship type',
    example: 'Father',
  })
  relationship?: string | null;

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
