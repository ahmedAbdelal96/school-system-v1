/**
 * Email Verification DTOs
 *
 * Data Transfer Objects for email verification operations
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEmail, Length, Matches } from 'class-validator';

/**
 * DTO for verifying email with token
 */
export class VerifyEmailDto {
  @ApiProperty({
    description: 'Email verification token from email link',
    example: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6',
  })
  @IsString()
  @IsNotEmpty()
  @Length(64, 64, { message: 'Invalid verification token format' })
  @Matches(/^[a-f0-9]{64}$/, {
    message: 'Invalid verification token format',
  })
  token: string;
}

/**
 * DTO for resending verification email
 */
export class ResendVerificationEmailDto {
  @ApiProperty({
    description: 'Email address to send verification to',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty()
  email: string;
}

/**
 * DTO for changing email (requires verification)
 */
export class ChangeEmailDto {
  @ApiProperty({
    description: 'New email address',
    example: 'newemail@example.com',
  })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty()
  newEmail: string;

  @ApiProperty({
    description: 'Current password for verification',
    example: 'MySecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  password: string;
}

/**
 * Response DTO for email verification initiation
 */
export class EmailVerificationInitiatedResponse {
  @ApiProperty({
    description: 'Success message',
    example: 'Verification email sent successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Email address where verification was sent',
    example: 'user@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'When the verification link expires',
    example: '2024-01-15T12:00:00.000Z',
  })
  expiresAt: Date;

  @ApiProperty({
    description: 'Seconds to wait before can resend',
    example: 300,
    required: false,
  })
  resendCooldown?: number;
}

/**
 * Response DTO for successful email verification
 */
export class EmailVerifiedResponse {
  @ApiProperty({
    description: 'Success message',
    example: 'Email verified successfully',
  })
  message: string;

  @ApiProperty({
    description: 'When email was verified',
    example: '2024-01-15T12:00:00.000Z',
  })
  verifiedAt: Date;

  @ApiProperty({
    description: 'Whether user can now access all features',
    example: true,
  })
  fullAccessGranted: boolean;
}
