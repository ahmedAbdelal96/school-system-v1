import { PartialType } from '@nestjs/swagger';
import { CreateGradeItemDto } from './create-grade-item.dto';

/**
 * DTO for updating a grade item
 * All fields are optional
 */
export class UpdateGradeItemDto extends PartialType(CreateGradeItemDto) {}
