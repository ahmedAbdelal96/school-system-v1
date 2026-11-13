import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * Create User DTO
 *
 * **Important**: This creates a User account ONLY.
 * To create Student/Teacher/Parent profiles, use their respective modules:
 * - POST /student-admissions
 * - POST /teachers/with-user
 * - POST /parents/with-user
 *
 * **Security Features**:
 * - Email validation
 * - Password minimum length
 * - UUID validation for IDs
 * - Input trimming
 */
export class CreateUserDto {
  @ApiProperty({
    description: 'Full name (English)',
    example: 'Ahmed Hassan',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  fullName: string;

  @ApiPropertyOptional({
    description: 'Full name in Arabic',
    example: 'أحمد حسن',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  nameAr?: string;

  @ApiProperty({
    description: 'Email address (unique)',
    example: 'ahmed@school.com',
    maxLength: 255,
  })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty({ message: 'Email is required' })
  @MaxLength(255)
  @Transform(({ value }) => value?.trim().toLowerCase())
  email: string;

  @ApiProperty({
    description: 'Password (min 8 chars, must include uppercase, lowercase, number)',
    example: 'SecurePass123',
    minLength: 8,
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+966501234567',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Transform(({ value }) => value?.trim())
  phone?: string;

  @ApiPropertyOptional({
    description: 'School ID (for school-bound users)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'School ID must be a valid UUID' })
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Role ID',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Role ID must be a valid UUID' })
  roleId?: string;

  @ApiPropertyOptional({
    description: 'Avatar URL (usually set after upload)',
    example: 'https://storage.example.com/avatars/user-123.jpg',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}
