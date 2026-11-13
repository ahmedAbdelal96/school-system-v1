import { PartialType } from '@nestjs/swagger';
import { CreateExamDto } from './create-exam.dto';

/**
 * DTO for updating an existing exam
 * All fields from CreateExamDto are optional
 */
export class UpdateExamDto extends PartialType(CreateExamDto) {}
