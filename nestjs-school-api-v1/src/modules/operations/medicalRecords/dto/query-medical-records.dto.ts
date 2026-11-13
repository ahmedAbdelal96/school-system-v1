import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

const MEDICAL_SORT_FIELDS = ['date', 'createdAt', 'diagnosis', 'doctorName'] as const;
const MEDICAL_SORT_ORDERS = ['asc', 'desc'] as const;

export class QueryMedicalRecordsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by student ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Search diagnosis, treatment, doctor, or student name',
    example: 'flu',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by doctor name',
    example: 'Dr. Sarah Ahmed',
  })
  @IsOptional()
  @IsString()
  doctorName?: string;

  @ApiPropertyOptional({
    description: 'Start date (inclusive)',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date (inclusive)',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Include related student details',
    example: true,
    default: false,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeStudent?: boolean = false;

  @ApiPropertyOptional({
    description: 'Sort by field',
    example: 'date',
    enum: MEDICAL_SORT_FIELDS,
    default: 'date',
  })
  @IsOptional()
  @IsIn(MEDICAL_SORT_FIELDS)
  sortBy?: (typeof MEDICAL_SORT_FIELDS)[number] = 'date';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: MEDICAL_SORT_ORDERS,
    default: 'desc',
  })
  @IsOptional()
  @IsIn(MEDICAL_SORT_ORDERS)
  sortOrder?: (typeof MEDICAL_SORT_ORDERS)[number] = 'desc';
}
