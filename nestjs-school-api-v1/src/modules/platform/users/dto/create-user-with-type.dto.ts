import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/**
 * Enhanced DTO for creating users with conditional type-specific fields
 * Validates required fields based on user type
 */
export class CreateUserWithTypeDto {
  // ===== BASIC USER FIELDS =====

  @ApiProperty({
    description: 'Full name of the user',
    example: 'Ahmed Hassan',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fullName: string;

  @ApiProperty({
    description: 'Unique email address',
    example: 'ahmed.hassan@school.edu.eg',
    maxLength: 255,
  })
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    description: 'Password (min 6 characters)',
    example: 'Password123!',
    minLength: 6,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+201234567890',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @ApiPropertyOptional({
    description: 'User address',
    example: '123 Main St, Cairo, Egypt',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: 'Avatar URL',
    example: 'http://localhost:8000/uploads/users/avatar/avatar-123.jpg',
  })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({
    description: 'School ID (required for school-specific users)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  // ===== USER TYPE FIELD =====

  @ApiProperty({
    description: 'User type - determines which additional fields are required',
    enum: ['TEACHER', 'STUDENT', 'PARENT', 'ADMIN', 'STAFF'],
    example: 'TEACHER',
  })
  @IsEnum(['TEACHER', 'STUDENT', 'PARENT', 'ADMIN', 'STAFF'])
  @IsNotEmpty()
  userType: string;

  // ===== TEACHER-SPECIFIC FIELDS =====

  @ApiPropertyOptional({
    description: 'Teacher specialization (required for teachers)',
    example: 'Mathematics',
  })
  @ValidateIf((o) => o.userType === 'TEACHER')
  @IsString()
  @IsOptional()
  specialization?: string;

  @ApiPropertyOptional({
    description: 'Teacher qualifications',
    example: 'PhD in Mathematics, 10 years experience',
  })
  @ValidateIf((o) => o.userType === 'TEACHER')
  @IsString()
  @IsOptional()
  qualifications?: string;

  @ApiPropertyOptional({
    description: 'Hire date',
    example: '2020-09-01',
  })
  @ValidateIf((o) => o.userType === 'TEACHER')
  @IsString()
  @IsOptional()
  hireDate?: string;

  // ===== STUDENT-SPECIFIC FIELDS =====

  @ApiPropertyOptional({
    description: 'Grade level ID (REQUIRED for students)',
    example: '123e4567-e89b-12d3-a456-426614174002',
  })
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsNotEmpty({ message: 'Grade level is required for students' })
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional({
    description: 'Class ID (optional for students)',
    example: '123e4567-e89b-12d3-a456-426614174003',
  })
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({
    description: 'Enrollment date',
    example: '2023-09-01',
  })
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsString()
  @IsOptional()
  enrollmentDate?: string;

  @ApiPropertyOptional({
    description: 'Student guardian name',
    example: 'Mohamed Hassan',
  })
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsString()
  @IsOptional()
  guardianName?: string;

  @ApiPropertyOptional({
    description: 'Guardian phone',
    example: '+201234567890',
  })
  @ValidateIf((o) => o.userType === 'STUDENT')
  @IsString()
  @IsOptional()
  guardianPhone?: string;

  // ===== PARENT-SPECIFIC FIELDS =====

  @ApiPropertyOptional({
    description: 'Relationship to student (e.g., Father, Mother, Guardian)',
    example: 'Father',
  })
  @ValidateIf((o) => o.userType === 'PARENT')
  @IsString()
  @IsOptional()
  @MaxLength(50)
  relationship?: string;

  @ApiPropertyOptional({
    description: 'Occupation',
    example: 'Engineer',
  })
  @ValidateIf((o) => o.userType === 'PARENT')
  @IsString()
  @IsOptional()
  occupation?: string;
}
