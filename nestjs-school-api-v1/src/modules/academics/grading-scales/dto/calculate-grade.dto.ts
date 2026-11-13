import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Min, Max } from 'class-validator';

/**
 * DTO for calculating grade based on score
 */
export class CalculateGradeDto {
  @ApiProperty({
    description: 'Score to calculate grade for',
    example: 85,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  score: number;
}
