export interface GradeEntity {
  id: string;
  schoolId: string;
  studentId: string;
  subjectId: string;
  classId: string;
  examId?: string;
  academicYearId: string;
  teacherId: string;
  gradeType: string;
  gradeTypeAr?: string;
  score: number;
  maxScore: number;
  isAbsent?: boolean;
  gradeLabel?: string;
  gradeLabelAr?: string;
  gpaValue?: number;
  remarks?: string;
  remarksAr?: string;
  createdAt: string;
  updatedAt: string;

  // Relations
  student?: {
    id: string;
    userId: string;
    user?: {
      fullName: string;
      firstName?: string;
      lastName?: string;
    };
  };
  subject?: {
    id: string;
    name: string;
    nameAr: string;
    code: string;
  };
  class?: {
    id: string;
    name: string;
    nameAr: string;
  };
  academicYear?: {
    id: string;
    name: string;
  };
  teacher?: {
    id: string;
    fullName: string;
  };
  studentName?: string;
  studentNameAr?: string;
  studentCode?: string | null;
  subjectName?: string;
  subjectNameAr?: string;
  className?: string;
  classNameAr?: string;
  teacherName?: string;
  teacherNameAr?: string;
  status?: GradeStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  publishedBy?: string | null;
  publishedAt?: string | null;
  rejectionReason?: string | null;
  isLocked?: boolean;
  students?: {
    id: string;
    users?: {
      fullName?: string;
      nameAr?: string;
    };
  };
  subjects?: {
    id: string;
    name?: string;
    nameAr?: string;
    code?: string;
  };
  classes?: {
    id: string;
    name?: string;
    nameAr?: string;
  };
  users?: {
    id: string;
    fullName?: string;
    nameAr?: string;
  };
}

/**
 * Grade lifecycle: born `draft` (invisible to parents/students, no
 * notification) → `pending_approval` → `approved` → `published`
 * (family-visible, notified) / `rejected`.
 */
export type GradeStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'published'
  | 'rejected';

export interface CreateGradeDto {
  studentId: string;
  subjectId: string;
  classId: string;
  academicYearId: string; // Typically current year
  teacherId?: string; // If not provided, inferred from current user
  gradeType: string;
  gradeTypeAr?: string;
  score: number;
  maxScore: number;
  isAbsent?: boolean;
  gradeLabel?: string;
  gradeLabelAr?: string;
  gpaValue?: number;
  remarks?: string;
  remarksAr?: string;
}

export interface UpdateGradeDto {
  score?: number;
  maxScore?: number;
  isAbsent?: boolean;
  gradeLabel?: string;
  gradeLabelAr?: string;
  gpaValue?: number;
  remarks?: string;
  remarksAr?: string;
}

export interface GradeQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  studentId?: string;
  subjectId?: string;
  classId?: string;
  examId?: string;
  academicYearId?: string;
  teacherId?: string;
  gradeType?: string;
  status?: GradeStatus;
  isLocked?: boolean;
  sortBy?: 'createdAt' | 'score' | 'gradeType' | 'studentName';
  sortOrder?: 'asc' | 'desc';
}

export type TeacherGradeQueryDto = Omit<GradeQueryDto, 'teacherId'>;

export interface GradeStatisticsEntity {
  totalGrades: number;
  averageScore: number;
  averageGPA: number;
  gradeDistribution: Record<string, number>;
  academicYearId?: string;
  classId?: string;
  subjectId?: string;
}

export interface TeacherGradeStatisticsQueryDto {
  classId?: string;
  subjectId?: string;
  academicYearId?: string;
  search?: string;
  gradeType?: string;
  status?: GradeQueryDto['status'];
  isLocked?: boolean;
}

export type TeacherCreateGradeDto = Omit<CreateGradeDto, 'teacherId'>;
export type TeacherUpdateGradeDto = Omit<UpdateGradeDto, 'teacherId'>;

export interface GradeListResponse {
  success?: boolean;
  data: GradeEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  message?: string;
}

export interface GradeResponse {
  success?: boolean;
  data: GradeEntity;
  message?: string;
}

export interface GradeStatisticsResponse {
  success?: boolean;
  data: GradeStatisticsEntity;
  message?: string;
}

// Grading Scales
export interface GradingScalesListResponse {
  data: GradingScaleEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface GradingScaleEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string;
  description?: string;
  isDefault: boolean;
  schoolName?: string;
  grades?: GradingScaleItemEntity[];
  gradesCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GradingScaleItemEntity {
  id: string;
  gradingScaleId: string;
  grade: string;
  gradeLabel?: string;
  gradeAr?: string;
  minScore: number;
  maxScore: number;
  gpaValue?: number;
  description?: string;
  descriptionAr?: string;
  passingGrade: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateGradingScaleDto {
  name: string;
  nameAr?: string;
  description?: string;
  isDefault?: boolean;
  schoolId?: string;
  grades?: Array<{
    grade: string;
    gradeLabel?: string;
    gradeAr?: string;
    minScore: number;
    maxScore: number;
    gpaValue?: number;
    description?: string;
    descriptionAr?: string;
    passingGrade: boolean;
    order?: number;
  }>;
}

export type UpdateGradingScaleDto = Partial<Omit<CreateGradingScaleDto, 'schoolId'>>;
