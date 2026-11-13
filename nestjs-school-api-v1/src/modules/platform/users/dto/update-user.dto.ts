import { PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsEmail, IsString } from 'class-validator';
import { UserStatus } from '@prisma/client';

/**
 * DTO لتحديث بيانات مستخدم
 * Partial type of CreateUserDto + status field + avatar field
 */
export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiPropertyOptional({
    description: 'حالة المستخدم',
    enum: UserStatus,
    example: UserStatus.Active,
  })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({
    description: 'البريد الإلكتروني',
    example: 'user@school.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'رابط صورة المستخدم',
    example: 'http://localhost:8000/uploads/users/avatar/avatar-123.jpg',
  })
  @IsOptional()
  @IsString()
  avatar?: string;
}
