import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

/**
 * DTO for Force Change Password
 *
 * Used when user is required to change their password on first login
 * (e.g., when an auto-generated password was assigned)
 */
export class ForceChangePasswordDto {
  @ApiProperty({
    description: 'Current/temporary password',
    example: 'TempPass123',
  })
  @IsString()
  @IsNotEmpty({ message: 'Current password is required' })
  currentPassword: string;

  @ApiProperty({
    description: 'New password (must meet complexity requirements)',
    example: 'NewSecurePassword123!',
    minLength: 8,
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  newPassword: string;

  @ApiProperty({
    description: 'Confirm new password (must match newPassword)',
    example: 'NewSecurePassword123!',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password confirmation is required' })
  confirmPassword: string;
}

/**
 * Response for Force Change Password
 */
export class ForceChangePasswordResponse {
  @ApiProperty({
    description: 'Success status',
    example: 'success',
  })
  status: string;

  @ApiProperty({
    description: 'Success message',
    example: 'Password changed successfully',
  })
  message: string;

  @ApiProperty({
    description: 'New access token (optional - re-login may be required)',
    required: false,
  })
  accessToken?: string;

  @ApiProperty({
    description: 'New refresh token (optional)',
    required: false,
  })
  refreshToken?: string;
}
