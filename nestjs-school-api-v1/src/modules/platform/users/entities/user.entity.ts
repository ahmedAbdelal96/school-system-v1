import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';

/**
 * User Entity
 * يُستخدم في الـ API Responses
 * ملاحظة: لا نرجع الـ password في الـ responses
 */
export class UserEntity {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Full name',
    example: 'Ahmed Hassan',
  })
  fullName: string;

  @ApiPropertyOptional({
    description: 'Email',
    example: 'ahmed.hassan@school.edu.eg',
  })
  email?: string | null;

  @ApiPropertyOptional({
    description: 'Phone',
    example: '+201234567890',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Address',
    example: '123 Main St, Cairo, Egypt',
  })
  address?: string | null;

  @ApiPropertyOptional({
    description: 'User avatar/image URL',
    example: 'http://localhost:8000/uploads/users/avatar/avatar-uuid-123.jpg',
  })
  avatar?: string | null;

  @ApiPropertyOptional({
    description: 'User status',
    enum: UserStatus,
    example: UserStatus.Active,
  })
  status?: UserStatus | null;

  @ApiPropertyOptional({
    description: 'Force password change on first login',
    example: false,
  })
  mustChangePassword?: boolean;

  @ApiPropertyOptional({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId?: string | null;

  @ApiPropertyOptional({
    description: 'School name',
    example: 'International School of Cairo',
  })
  schoolName?: string | null;

  @ApiPropertyOptional({
    description: 'Role ID',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  roleId?: string | null;

  @ApiPropertyOptional({
    description: 'Role name',
    example: 'Admin',
  })
  roleName?: string | null;

  // role
  @ApiPropertyOptional({
    description: 'Role',
    example: 'Admin',
  })
  role?: string | null;

  @ApiPropertyOptional({
    description: 'Failed attempts',
    example: 0,
  })
  failedAttempts?: number | null;

  @ApiPropertyOptional({
    description: 'Creation date',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Update date',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt?: Date | null;

  /**
   * Constructor to delete the password from the response
   */
  constructor(partial: Partial<UserEntity>) {
    Object.assign(this, partial);
    // Delete the password if it exists
    delete (this as any).password;
  }
}
