import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubjectGradeEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional()
  subjectNameAr?: string;

  @ApiProperty()
  totalGrades: number;

  @ApiProperty()
  averageScore: number;

  @ApiProperty()
  averageGPA: number;

  @ApiPropertyOptional()
  latestGrade?: string;
}

export class StudentGradeAggregationEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional()
  studentNameAr?: string;

  @ApiProperty()
  totalGrades: number;

  @ApiProperty()
  overallAverage: number;

  @ApiProperty()
  overallGPA: number;

  @ApiProperty({ type: [SubjectGradeEntity] })
  subjectGrades: SubjectGradeEntity[];

  @ApiPropertyOptional()
  academicYearId?: string;

  @ApiPropertyOptional()
  classId?: string;
}

export class ClassGradeAggregationEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional()
  classNameAr?: string;

  @ApiProperty()
  totalStudents: number;

  @ApiProperty()
  totalGrades: number;

  @ApiProperty()
  classAverage: number;

  @ApiProperty()
  classGPA: number;

  @ApiProperty()
  highPerformers: number;

  @ApiProperty()
  lowPerformers: number;

  @ApiPropertyOptional()
  academicYearId?: string;

  @ApiPropertyOptional()
  subjectId?: string;
}

export class GradeStatisticsEntity {
  @ApiProperty()
  totalGrades: number;

  @ApiProperty()
  averageScore: number;

  @ApiProperty()
  averageGPA: number;

  @ApiProperty()
  gradeDistribution: Record<string, number>;

  @ApiPropertyOptional()
  academicYearId?: string;

  @ApiPropertyOptional()
  classId?: string;

  @ApiPropertyOptional()
  subjectId?: string;
}
