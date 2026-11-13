import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

/**
 * DTO لتعيين دور للمستخدم
 * Used for assigning role to user
 */
export class AssignRoleDto {
  @ApiProperty({
    description: 'معرف الدور',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID()
  @IsNotEmpty()
  roleId: string;
}
