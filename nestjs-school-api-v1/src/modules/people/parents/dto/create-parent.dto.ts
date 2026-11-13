import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  IsEmail,
  MinLength,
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
    example: ['sms', 'whatsapp'],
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
 * Create Parent DTO
 *
 * **Business Rules**:
 * - userId is REQUIRED (every parent must have a user account)
 * - User must exist and have Parent role
 * - School must exist
 * - One parent record per user per school
 *
 * **Note**: For creating a parent WITH a new user account in one request,
 * use POST /parents/with-user endpoint instead.
 */
export class CreateParentDto {
  @ApiProperty({
    description: 'User ID (required - every parent must have a user account)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty({ message: 'User ID is required' })
  userId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Relationship type (e.g., Father, Mother, Guardian)',
    example: 'Father',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  relationship?: string;
}

/**
 * User data for creating a user account along with a parent profile
 *
 * **Password Behavior**:
 * - If password provided → use it
 * - If password NOT provided → auto-generate secure password
 * - Generated password returned in response (one-time)
 */
export class ParentUserDataDto {
  @ApiProperty({
    description: 'Full name (English)',
    example: 'Hassan Mohammed',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  fullName: string;

  @ApiPropertyOptional({
    description: 'Full name in Arabic',
    example: 'حسن محمد',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Transform(({ value }) => value?.trim())
  nameAr?: string;

  @ApiProperty({
    description: 'Email address (required)',
    example: 'hassan.parent@example.com',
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
    example: 'https://storage.example.com/avatars/parent-123.jpg',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;
}

/**
 * DTO for creating a parent WITH a new user account in one request
 *
 * **Use Case**:
 * When admin wants to create a parent AND give them system access.
 */
export class CreateParentWithUserDto {
  @ApiProperty({
    description: 'User account data',
    type: ParentUserDataDto,
  })
  @ValidateNested()
  @Type(() => ParentUserDataDto)
  user: ParentUserDataDto;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID()
  @Transform(({ value }) => value?.trim())
  schoolId: string;

  @ApiPropertyOptional({
    description: 'Relationship type (e.g., Father, Mother, Guardian)',
    example: 'Father',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  relationship?: string;

  @ApiPropertyOptional({
    description: 'Options for sending password notification',
    type: PasswordNotificationOptions,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PasswordNotificationOptions)
  notification?: PasswordNotificationOptions;
}
