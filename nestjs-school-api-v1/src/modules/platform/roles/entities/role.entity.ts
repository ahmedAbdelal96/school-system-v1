import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleType } from '@prisma/client';

/**
 * Role Entity
 * Used to represent the role in API responses
 */
export class RoleEntity {
  @ApiProperty({
    description: 'The ID of the role (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'The name of the role',
    example: RoleType.Superadmin,
  })
  name: RoleType;

  @ApiPropertyOptional({
    description: 'The description of the role',
    example: 'Has full administrative privileges',
  })
  description?: string | null;

  @ApiProperty({
    description: 'Whether the role is a system role',
    example: true,
  })
  isSystem: boolean | null;

  @ApiProperty({
    description: 'Whether the role is deleted (soft delete)',
    example: false,
  })
  isDeleted: boolean | null;

  @ApiProperty({
    description: 'The creation date',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt: Date | null;

  @ApiProperty({
    description: 'The last update date',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt: Date | null;

  @ApiProperty({
    description: 'A list of user names associated with the role (full name)',
    type: [String],
    example: ['John Doe', 'Jane Smith'],
  })
  users: string[] | null;

  constructor(partial: Partial<RoleEntity>) {
    Object.assign(this, {
      id: partial.id,
      name: partial.name,
      description: partial.description ?? undefined,
      isSystem: partial.isSystem ?? false,
      isDeleted: partial.isDeleted ?? false,
      createdAt: partial.createdAt ?? new Date(),
      updatedAt: partial.updatedAt ?? new Date(),
      users: partial.users ?? [],
    });
  }
}
