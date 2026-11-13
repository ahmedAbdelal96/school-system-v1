import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsString,
  IsEmail,
  MinLength,
  MaxLength,
  ValidateNested,
  IsArray,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/**
 * Notification channel options for sending credentials
 */
export enum NotificationChannel {
  SMS = 'sms',
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

/**
 * Options for sending password notification to user
 */
export class PasswordNotificationOptions {
  @ApiPropertyOptional({
    description: 'Send password notification via selected channels',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  sendNotification?: boolean;

  @ApiPropertyOptional({
    description: 'Channels to send notification (in priority order)',
    enum: NotificationChannel,
    isArray: true,
    example: ['sms', 'email'],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(NotificationChannel, { each: true })
  channels?: NotificationChannel[];

  @ApiPropertyOptional({
    description: 'Language for notification message',
    example: 'ar',
    default: 'ar',
  })
  @IsOptional()
  @IsString()
  language?: 'en' | 'ar';
}

/**
 * Create Teacher DTO
 *
 * **Security Features**:
 * - UUID v4 validation (SQL injection protection)
 * - Trim whitespace (injection prevention)
 * - Clear error messages
 *
 * **Business Rules**:
 * - userId is REQUIRED (every teacher must have a user account)
 * - User must exist and have Teacher role
 * - School must exist
 * - One teacher per user per school
 *
 * **Note**: For creating a teacher WITH a new user account in one request,
 * use POST /teachers/with-user endpoint instead.
 */
export class CreateTeacherDto {
  @ApiProperty({
    description: 'User ID (required - every teacher must have a user account)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'User ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'User ID is required' })
  @Transform(({ value }) => value?.trim())
  userId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  @IsNotEmpty({ message: 'School ID is required' })
  @Transform(({ value }) => value?.trim())
  schoolId: string;
}

/**
 * User data for creating a user account along with a teacher profile
 *
 * **Password Behavior**:
 * - If password provided → use it
 * - If password NOT provided → auto-generate secure password
 * - Generated password returned in response (one-time)
 */
export class TeacherUserDataDto {
  @ApiProperty({
    description: 'Full name (English)',
    example: 'Mohammed Ali',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  fullName: string;

  @ApiPropertyOptional({
    description: 'Full name in Arabic',
    example: 'محمد علي',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  nameAr?: string;

  @ApiProperty({
    description: 'Email address (required)',
    example: 'mohammed.teacher@school.com',
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Invalid email format' })
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;

  @ApiPropertyOptional({
    description: 'Password (optional - auto-generated if not provided)',
    example: 'SecurePass123',
    minLength: 8,
  })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password?: string;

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
    description: 'Avatar URL',
    example: 'https://storage.example.com/avatars/teacher-123.jpg',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}

/**
 * DTO for creating a teacher WITH a new user account in one request
 *
 * **Use Case**:
 * When admin wants to create a teacher AND give them system access.
 *
 * **Flow**:
 * 1. Create User account with provided credentials
 * 2. Create Teacher profile linked to the new User
 * 3. Return both records
 */
export class CreateTeacherWithUserDto {
  @ApiProperty({
    description: 'User account data',
    type: TeacherUserDataDto,
  })
  @ValidateNested()
  @Type(() => TeacherUserDataDto)
  user: TeacherUserDataDto;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID('4', { message: 'School ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Options for sending password notification',
    type: PasswordNotificationOptions,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PasswordNotificationOptions)
  notification?: PasswordNotificationOptions;
}
