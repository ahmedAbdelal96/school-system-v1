import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AcademicTermEntity {
  @ApiProperty({
    description: 'Academic Term ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Academic Year ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  academicYearId: string;

  @ApiProperty({
    description: 'Term name (English)',
    example: 'Term 1',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Term name (Arabic)',
    example: 'الفصل الدراسي الأول',
  })
  nameAr?: string;

  @ApiProperty({
    description: 'Start Date',
    example: '2024-09-01',
  })
  startDate: Date;

  @ApiProperty({
    description: 'End Date',
    example: '2024-12-15',
  })
  endDate: Date;

  @ApiProperty({
    description: 'Status',
    example: 'active',
  })
  status?: string;

  @ApiProperty({
    description: 'Created At',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Updated At',
  })
  updatedAt: Date;

  constructor(partial: Partial<AcademicTermEntity>) {
    Object.assign(this, partial);
  }
}
