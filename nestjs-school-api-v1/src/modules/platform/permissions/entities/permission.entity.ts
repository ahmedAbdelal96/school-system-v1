import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Permission Entity
 * Used to represent the permission in the API responses
 */
export class PermissionEntity {
  @ApiProperty({
    description: 'Permission ID (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Permission name',
    example: 'Create User',
  })
  name: string;

  @ApiProperty({
    description: 'Permission name in Arabic',
    example: 'Create User',
  })
  nameAr: string;

  @ApiPropertyOptional({
    description: 'Permission description',
    example: 'Has full administrative privileges',
  })
  description?: string | null;

  @ApiProperty({
    description: 'Creation date',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt: Date | null;

  @ApiProperty({
    description: 'Last update date',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt: Date | null;

  @ApiProperty({
    description: 'List of user names associated with the permission (full name)',
    type: [String],
    example: ['John Doe', 'Jane Smith'],
  })
  users: string[] | null;

  constructor(partial: Partial<PermissionEntity>) {
    Object.assign(this, {
      id: partial.id,
      name: partial.name,
      nameAr: partial.nameAr,
      description: partial.description ?? undefined,
      createdAt: partial.createdAt ?? new Date(),
      updatedAt: partial.updatedAt ?? new Date(),
      users: partial.users ?? [],
    });
  }
}
