import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional, IsBoolean } from 'class-validator';

/**
 * DTO for creating a new role
 */
export class CreateRoleDto {
  @ApiProperty({
    description: 'Role name',
    example: 'Superadmin',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    description: 'Role description',
    example: 'Superadmin',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Is system',
    example: true,
  })
  @IsBoolean()
  @IsNotEmpty()
  isSystem: boolean;

  @ApiProperty({
    description: 'Is deleted',
    example: false,
  })
  @IsBoolean()
  @IsOptional()
  isDeleted: boolean;
}
