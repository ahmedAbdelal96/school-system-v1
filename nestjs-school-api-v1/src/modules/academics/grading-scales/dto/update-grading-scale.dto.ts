import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateGradingScaleDto } from './create-grading-scale.dto';

/**
 * DTO for updating a grading scale
 * All fields are optional
 */
export class UpdateGradingScaleDto extends PartialType(
  OmitType(CreateGradingScaleDto, ['schoolId'] as const),
) {}
