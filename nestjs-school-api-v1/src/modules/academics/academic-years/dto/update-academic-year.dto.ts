import { PartialType } from '@nestjs/swagger';
import { CreateAcademicYearDto } from './create-academic-year.dto';

/**
 *@desc DTO for updating an academic year
 */
export class UpdateAcademicYearDto extends PartialType(CreateAcademicYearDto) {}
