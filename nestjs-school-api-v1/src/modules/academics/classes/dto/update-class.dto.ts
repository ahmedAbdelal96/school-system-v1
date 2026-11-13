import { OmitType, PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { CreateClassDto } from './create-class.dto';

/**
 * DTO for updating an existing class
 * All fields are optional, but schoolId is ignored during update
 */
export class UpdateClassDto extends PartialType(OmitType(CreateClassDto, ['schoolId'] as const)) {
  @ApiPropertyOptional({
    description: 'School ID (ignored during update - class cannot change school)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  schoolId?: string;
}
