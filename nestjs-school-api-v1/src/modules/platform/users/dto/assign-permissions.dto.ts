import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsUUID } from 'class-validator';

/**
 * DTO لتعيين صلاحيات للمستخدم
 * Used for assigning permissions to user
 */
export class AssignPermissionsDto {
  @ApiProperty({
    description: 'قائمة معرفات الصلاحيات',
    example: ['123e4567-e89b-12d3-a456-426614174002', '123e4567-e89b-12d3-a456-426614174003'],
    type: [String],
  })
  @IsArray()
  @IsNotEmpty()
  @IsUUID('4', { each: true })
  permissionIds: string[];
}
