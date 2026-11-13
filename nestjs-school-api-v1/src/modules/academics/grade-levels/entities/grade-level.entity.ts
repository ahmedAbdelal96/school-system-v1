import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GradeLevelEntity {
  @ApiProperty({ description: 'Grade level ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ description: 'School ID', example: '123e4567-e89b-12d3-a456-426614174000' })
  schoolId: string;

  @ApiProperty({ description: 'Grade level name (English)', example: 'Grade 1' })
  name: string;

  @ApiPropertyOptional({ description: 'Grade level name (Arabic)', example: 'الصف الأول' })
  nameAr?: string | null;

  @ApiProperty({ description: 'Unique code per school', example: 'GRD-1' })
  code: string;

  @ApiPropertyOptional({ description: 'Educational stage', example: 'Primary' })
  stage?: string | null;

  @ApiPropertyOptional({ description: 'Description of grade level' })
  description?: string | null;

  @ApiProperty({ description: 'Display order within the school', example: 1 })
  displayOrder: number;

  @ApiProperty({ description: 'Soft delete flag', example: false })
  isDeleted: boolean;

  @ApiPropertyOptional({ description: 'Soft delete timestamp' })
  deletedAt?: Date | null;

  @ApiPropertyOptional({ description: 'User who deleted the grade level' })
  deletedBy?: string | null;

  @ApiPropertyOptional({ description: 'Creation timestamp' })
  createdAt?: Date | null;

  @ApiPropertyOptional({ description: 'Last update timestamp' })
  updatedAt?: Date | null;

  @ApiPropertyOptional({ description: 'School name', example: 'International School of Cairo' })
  schoolName?: string;

  constructor(partial: Partial<GradeLevelEntity>) {
    Object.assign(this, partial);
  }
}
