/**
 * Exam Types
 * Based on nestjs-school-api-v1/src/modules/exams/
 */

// ============================================================================
// ENUMS
// ============================================================================

/**
 * Exam Types (from Prisma schema)
 * NOTE: Use database values, NOT DTO values!
 */
export enum ExamType {
  CHECK_TEST = 'CheckTest',
  MID_TERM = 'MidTerm',
  FINAL = 'Final',
  QUIZ = 'Quiz',
}

// ============================================================================
// MAIN ENTITIES
// ============================================================================

export interface ExamEntity {
  id: string;
  schoolId: string;
  schoolName?: string;
  subjectId: string;
  subjectName?: string;
  subjectNameAr?: string;
  classId: string;
  className?: string;
  academicYearId: string;
  academicYearName?: string;
  examType: ExamType;
  name: string;
  nameAr?: string;
  examDate: string; // ISO date string from API
  startTime: string;
  endTime: string;
  duration: number; // minutes
  totalMarks: number;
  passingMarks: number;
  room?: string;
  instructions?: string;
  gradingScaleId?: string;
  gradingScaleName?: string;
  resultsCount?: number; // Number of submitted results
  createdAt: string;
  updatedAt: string;
}

export interface ExamResultEntity {
  id: string;
  examId: string;
  examTitle?: string;
  studentId: string;
  studentName?: string;
  score: number;
  totalMarks: number;
  gradeLabel?: string; // A, B, C, etc.
  gradeLabelAr?: string;
  gpaValue?: number;
  passed: boolean;
  isAbsent?: boolean;
  remarks?: string;
  remarksAr?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamStatistics {
  examId: string;
  totalStudents: number; // Students in class
  attendedStudents: number; // Results submitted
  passedStudents: number;
  failedStudents: number;
  passRate: number; // Percentage
  averageScore: number;
  highestScore: number;
  lowestScore: number;
}

// ============================================================================
// REQUEST DTOs
// ============================================================================

export interface CreateExamDto {
  name: string;
  nameAr?: string;
  examType: ExamType;
  subjectId: string;
  classId: string;
  academicYearId?: string;
  examDate: string; // ISO date YYYY-MM-DD
  startTime: string; // HH:mm:ss
  endTime: string;
  duration: number;
  totalMarks: number;
  passingMarks: number;
  room?: string;
  instructions?: string;
  gradingScaleId?: string;
}

export interface UpdateExamDto extends Partial<CreateExamDto> {}

export type TeacherExamQueryDto = ExamQueryDto;
export type TeacherCreateExamDto = CreateExamDto;
export type TeacherUpdateExamDto = UpdateExamDto;

export interface RecordSingleResultDto {
  studentId: string;
  score: number;
  isAbsent?: boolean;
  remarks?: string;
  remarksAr?: string;
  gradingScaleId?: string; // Optional override
}

export interface RecordBulkResultDto {
  results: Array<{
    studentId: string;
    score: number;
    isAbsent?: boolean;
    remarks?: string;
    remarksAr?: string;
  }>;
  gradingScaleId?: string;
}

export interface ExamQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  classId?: string;
  subjectId?: string;
  examType?: ExamType;
  academicYearId?: string;
  fromDate?: string;
  toDate?: string;
  upcomingOnly?: boolean;
  sortBy?: 'examDate' | 'createdAt' | 'name' | 'totalMarks';
  sortOrder?: 'asc' | 'desc';
  includeRelations?: boolean;
}

// ============================================================================
// RESPONSE DTOs
// ============================================================================

export interface ExamListResponse {
  data: ExamEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface BulkResultsResponse {
  successCount: number;
  failedCount: number;
  results: ExamResultEntity[];
  errors?: Array<{
    studentId: string;
    error: string;
  }>;
}
