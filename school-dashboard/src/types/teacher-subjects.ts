/**
 * Teacher Subjects Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/teacher-subjects/
 */

// ============================================================================
// ENTITIES
// ============================================================================

export interface TeacherSubjectEntity {
  id: string;
  teacherId: string;
  subjectId: string;
  schoolId: string;
  qualificationLevel?: string | null;
  yearsOfExperience?: number | null;
  notes?: string | null;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TeacherSubjectWithRelations extends TeacherSubjectEntity {
  users?: {
    id: string;
    fullName: string;
    email: string | null;
  };
  subjects?: {
    id: string;
    name: string;
    nameAr: string | null;
    code: string;
  };
  schools?: {
    id: string;
    name: string;
    nameAr: string | null;
  };
}

// ============================================================================
// DTOs
// ============================================================================

export interface CreateTeacherSubjectDto {
  teacherId: string;
  subjectId: string;
  schoolId: string;
  qualificationLevel?: string;
  yearsOfExperience?: number;
  notes?: string;
  isActive?: boolean;
}

export interface UpdateTeacherSubjectDto {
  qualificationLevel?: string;
  yearsOfExperience?: number;
  notes?: string;
  isActive?: boolean;
}

export interface QueryTeacherSubjectsDto {
  page?: number;
  limit?: number;
  teacherId?: string;
  subjectId?: string;
  schoolId?: string;
  isActive?: boolean;
  includeDeleted?: boolean;
}

// ============================================================================
// RESPONSES
// ============================================================================

export interface TeacherSubjectListResponse {
  data: TeacherSubjectWithRelations[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Teacher self subject assignments response
 */
export type MyTeacherSubjectsResponse = TeacherSubjectWithRelations[];
