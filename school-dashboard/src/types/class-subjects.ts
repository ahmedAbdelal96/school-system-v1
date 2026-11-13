/**
 * Class Subjects Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/class-subjects/
 */

// ============================================================================
// ENTITIES
// ============================================================================

export interface ClassSubjectEntity {
  id: string;
  classId: string;
  schoolId: string;
  subjectId: string;
  teacherId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ClassSubjectWithRelations extends ClassSubjectEntity {
  classes?: {
    id: string;
    name: string;
    nameAr?: string | null;
  };
  subjects?: {
    id: string;
    name: string;
    nameAr?: string | null;
    code: string;
  };
  users?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email: string | null;
  };
}

// ============================================================================
// DTOs
// ============================================================================

export interface CreateClassSubjectDto {
  classId: string;
  schoolId: string;
  subjectId: string;
  teacherId: string;
}

export interface UpdateClassSubjectDto {
  teacherId: string;
}

export interface QueryClassSubjectsDto {
  page?: number;
  limit?: number;
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  schoolId?: string;
}

// ============================================================================
// RESPONSES
// ============================================================================

export interface ClassSubjectListResponse {
  data: ClassSubjectWithRelations[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}
