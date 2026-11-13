import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TranscriptSubjectEntity {
  @ApiProperty()
  subjectId: string;

  @ApiProperty()
  subjectName: string;

  @ApiPropertyOptional()
  subjectNameAr?: string;

  @ApiProperty({ type: [Object] })
  grades: Array<{
    gradeType: string;
    score: number;
    maxScore: number;
    gradeLabel?: string;
    gpaValue?: number;
  }>;

  @ApiProperty()
  totalScore: number;

  @ApiProperty()
  maxPossibleScore: number;

  @ApiProperty()
  percentage: number;

  @ApiProperty()
  averageGPA: number;
}

export class TranscriptEntity {
  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional()
  studentNameAr?: string;

  @ApiProperty()
  schoolName: string;

  @ApiPropertyOptional()
  schoolNameAr?: string;

  @ApiProperty()
  academicYear: string;

  @ApiProperty()
  className: string;

  @ApiPropertyOptional()
  classNameAr?: string;

  @ApiProperty()
  gradeLevelName: string;

  @ApiPropertyOptional()
  gradeLevelNameAr?: string;

  @ApiProperty()
  overallGPA: number;

  @ApiProperty()
  overallPercentage: number;

  @ApiProperty()
  totalScore: number;

  @ApiProperty()
  maxPossibleScore: number;

  @ApiProperty({ type: [TranscriptSubjectEntity] })
  subjects: TranscriptSubjectEntity[];

  @ApiProperty()
  generatedAt: Date;

  @ApiPropertyOptional()
  remarks?: string;

  @ApiPropertyOptional()
  remarksAr?: string;
}
