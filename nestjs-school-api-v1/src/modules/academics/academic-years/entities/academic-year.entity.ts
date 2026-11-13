import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ACADEMIC_YEAR_STATUSES, AcademicYearStatus } from '../../academic-lifecycle';

/**
 *@desc Academic Year Entity
 *@usedIn API Responses
 */
export class AcademicYearEntity {
  @ApiProperty({
    description: 'Academic year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Academic year name',
    example: '2024-2025',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Academic year name in Arabic',
    example: '2024-2025',
  })
  nameAr?: string | null;

  @ApiProperty({
    description: 'Start date',
    example: '2024-09-01T00:00:00.000Z',
  })
  startDate: Date;

  @ApiProperty({
    description: 'End date',
    example: '2025-06-30T00:00:00.000Z',
  })
  endDate: Date;

  @ApiProperty({ enum: ACADEMIC_YEAR_STATUSES, example: 'active' })
  status?: AcademicYearStatus | string | null;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string | null;

  @ApiPropertyOptional({
    description: 'School name',
    example: 'International School of Cairo',
  })
  schoolName?: string;

  @ApiPropertyOptional({
    description: 'Creation timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Last update timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  updatedAt?: Date | null;

  constructor(partial: Partial<AcademicYearEntity>) {
    Object.assign(this, partial);
  }
}
