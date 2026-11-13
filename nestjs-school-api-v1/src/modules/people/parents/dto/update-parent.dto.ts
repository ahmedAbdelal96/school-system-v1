import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateParentDto {
  @ApiPropertyOptional({
    description: 'Relationship type (e.g., Father, Mother, Guardian)',
    example: 'Guardian',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  relationship?: string;
}
