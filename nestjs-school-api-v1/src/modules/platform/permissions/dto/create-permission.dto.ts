import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

/**
 * DTO لإنشاء صلاحية جديدة
 */
export class CreatePermissionDto {
  @ApiProperty({
    description: 'Permission name',
    example: 'Create User',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Permission name in Arabic',
    example: 'إنشاء مستخدم',
  })
  @IsString()
  @IsNotEmpty()
  nameAr: string;

  @ApiPropertyOptional({
    description: 'Permission description',
    example: 'Create User',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
