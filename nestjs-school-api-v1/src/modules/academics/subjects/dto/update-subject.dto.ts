import { OmitType, PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { CreateSubjectDto } from './create-subject.dto';

/**
 * DTO for updating an existing subject
 * All fields are optional, but schoolId is ignored during update
 */
export class UpdateSubjectDto extends PartialType(
  OmitType(CreateSubjectDto, ['schoolId'] as const),
) {
  @ApiPropertyOptional({
    description: 'School ID (ignored during update - subject cannot change school)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  schoolId?: string;
}
