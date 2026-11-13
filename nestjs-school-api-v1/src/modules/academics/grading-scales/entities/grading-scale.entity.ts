import { ApiProperty } from '@nestjs/swagger';

/**
 * Grade Item Entity
 * Represents a single grade level within a grading scale
 */
export class GradeItemEntity {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  gradingScaleId: string;

  @ApiProperty({ example: 'A' })
  grade: string;

  @ApiProperty({ example: 'Excellent', required: false })
  gradeLabel?: string;

  @ApiProperty({ example: 'امتياز', required: false })
  gradeAr?: string;

  @ApiProperty({ example: 90 })
  minScore: number;

  @ApiProperty({ example: 100 })
  maxScore: number;

  @ApiProperty({ example: 4.0, required: false })
  gpaValue?: number;

  @ApiProperty({ example: 'Excellent performance', required: false })
  description?: string;

  @ApiProperty({ example: 'أداء ممتاز', required: false })
  descriptionAr?: string;

  @ApiProperty({ example: true })
  passingGrade: boolean;

  @ApiProperty({ example: 1, required: false })
  order?: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  constructor(partial: Partial<GradeItemEntity>) {
    Object.assign(this, partial);
  }
}

/**
 * Grading Scale Entity
 * Represents a complete grading scale with all its grade levels
 */
export class GradingScaleEntity {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  schoolId: string;

  @ApiProperty({ example: 'High School Grading Scale' })
  name: string;

  @ApiProperty({ example: 'سلم تقديرات المرحلة الثانوية', required: false })
  nameAr?: string;

  @ApiProperty({ example: 'Standard grading scale for high school students', required: false })
  description?: string;

  @ApiProperty({ example: true })
  isDefault: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ example: 'Al-Noor School', required: false })
  schoolName?: string;

  @ApiProperty({ type: [GradeItemEntity], required: false })
  grades?: GradeItemEntity[];

  @ApiProperty({ example: 5, required: false })
  gradesCount?: number;

  constructor(partial: Partial<GradingScaleEntity>) {
    Object.assign(this, partial);

    if (this.grades && Array.isArray(this.grades)) {
      this.grades = this.grades.map((grade) => new GradeItemEntity(grade));
    }
  }
}

/**
 * Paginated Grading Scales Response
 */
export class PaginatedGradingScalesResponse {
  @ApiProperty({ type: [GradingScaleEntity] })
  data: GradingScaleEntity[];

  @ApiProperty({
    example: {
      total: 100,
      page: 1,
      limit: 10,
      totalPages: 10,
      hasNextPage: true,
      hasPreviousPage: false,
    },
  })
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

/**
 * Calculate Grade Response
 */
export class CalculateGradeResponse {
  @ApiProperty({ example: 'A' })
  grade: string;

  @ApiProperty({ example: 'امتياز', required: false })
  gradeAr?: string;

  @ApiProperty({ example: 4.0, required: false })
  gpaValue?: number;

  @ApiProperty({ example: true })
  passing: boolean;

  @ApiProperty({ example: 85 })
  score: number;

  @ApiProperty({ example: 'Excellent performance', required: false })
  description?: string;

  @ApiProperty({ example: 'أداء ممتاز', required: false })
  descriptionAr?: string;
}
