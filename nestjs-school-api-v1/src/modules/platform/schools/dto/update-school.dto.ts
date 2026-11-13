import { PartialType } from '@nestjs/swagger';
import { CreateSchoolDto } from './create-school.dto';

/**
 * DTO for updating an existing school
 * All fields are optional
 */
export class UpdateSchoolDto extends PartialType(CreateSchoolDto) {}
