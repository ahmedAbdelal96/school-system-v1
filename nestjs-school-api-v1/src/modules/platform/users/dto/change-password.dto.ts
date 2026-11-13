import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

/**
 * DTO لتغيير كلمة المرور
 * Used for changing user password
 */
export class ChangePasswordDto {
  @ApiProperty({
    description: 'كلمة المرور الحالية',
    example: 'OldPassword123!',
  })
  @IsString()
  @IsNotEmpty({ message: 'Current Password should be not empty....' })
  currentPassword: string;

  @ApiProperty({
    description: 'كلمة المرور الجديدة',
    example: 'NewPassword123!',
    minLength: 6,
  })
  @IsString()
  @IsNotEmpty({ message: 'New Password should be not empty....' })
  @MinLength(6)
  newPassword: string;

  @ApiProperty({
    description: 'كلمة المرور الجديدة',
    example: 'NewPassword123!',
    minLength: 6,
  })
  @IsString()
  @IsNotEmpty({ message: 'Confirm Password should be not empty....' })
  @MinLength(6)
  confirmPassword: string;
}
