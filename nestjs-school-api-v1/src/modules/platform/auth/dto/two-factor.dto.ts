/**
 * Two-Factor Authentication DTOs
 *
 * Data Transfer Objects for 2FA operations
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Matches, Length, IsOptional } from 'class-validator';

/**
 * DTO for enabling 2FA
 */
export class Enable2FADto {
  @ApiProperty({
    description: 'User password for verification',
    example: 'MySecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  password: string;
}

/**
 * DTO for verifying 2FA setup
 */
export class Verify2FASetupDto {
  @ApiProperty({
    description: '6-digit TOTP code from authenticator app',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: '2FA code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, {
    message: '2FA code must contain only digits',
  })
  code: string;
}

/**
 * DTO for verifying 2FA during login
 */
export class Verify2FALoginDto {
  @ApiProperty({
    description: '6-digit TOTP code from authenticator app',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: '2FA code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, {
    message: '2FA code must contain only digits',
  })
  code: string;

  @ApiProperty({
    description: 'Temporary token from initial login',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  tempToken: string;
}

/**
 * DTO for disabling 2FA
 */
export class Disable2FADto {
  @ApiProperty({
    description: 'User password for verification',
    example: 'MySecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({
    description: '6-digit TOTP code from authenticator app (if 2FA is currently enabled)',
    example: '123456',
    required: false,
  })
  @IsString()
  @IsOptional()
  @Length(6, 6, { message: '2FA code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, {
    message: '2FA code must contain only digits',
  })
  code?: string;
}

/**
 * DTO for using backup code
 */
export class UseBackupCodeDto {
  @ApiProperty({
    description: 'Backup code in format XXXX-XXXX-XXXX',
    example: 'ABCD-EFGH-IJKL',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i, {
    message: 'Invalid backup code format. Expected: XXXX-XXXX-XXXX',
  })
  backupCode: string;

  @ApiProperty({
    description: 'Temporary token from initial login',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  tempToken: string;
}

/**
 * DTO for regenerating backup codes
 */
export class RegenerateBackupCodesDto {
  @ApiProperty({
    description: 'User password for verification',
    example: 'MySecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({
    description: '6-digit TOTP code from authenticator app',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: '2FA code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, {
    message: '2FA code must contain only digits',
  })
  code: string;
}

/**
 * Response DTO for 2FA setup
 */
export class TwoFactorSetupResponse {
  @ApiProperty({
    description: 'Base32 encoded secret (keep this secure!)',
    example: 'JBSWY3DPEHPK3PXP',
  })
  secret: string;

  @ApiProperty({
    description: 'OTP Auth URL for manual entry',
    example:
      'otpauth://totp/SmartSchool:user@example.com?secret=JBSWY3DPEHPK3PXP&issuer=SmartSchool',
  })
  otpAuthUrl: string;

  @ApiProperty({
    description: 'QR code as data URL (show this to user)',
    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
  })
  qrCodeDataUrl: string;

  @ApiProperty({
    description: 'Backup codes for account recovery (show once, user must save)',
    example: ['ABCD-EFGH-IJKL', 'MNOP-QRST-UVWX'],
    type: [String],
  })
  backupCodes: string[];
}

/**
 * Response DTO for backup codes regeneration
 */
export class BackupCodesResponse {
  @ApiProperty({
    description: 'New backup codes (show once, user must save)',
    example: ['ABCD-EFGH-IJKL', 'MNOP-QRST-UVWX'],
    type: [String],
  })
  backupCodes: string[];
}
