/**
 * Subjects Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/subjects/
 */

// ============================================================================
// ENTITIES
// ============================================================================

export interface SubjectEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string | null;
  code: string;
  description?: string | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// DTOs
// ============================================================================

export interface CreateSubjectDto {
  schoolId: string;
  name: string;
  nameAr?: string;
  code: string;
  description?: string;
}

export interface UpdateSubjectDto {
  name?: string;
  nameAr?: string;
  code?: string;
  description?: string;
}

export interface QuerySubjectsDto {
  page?: number;
  limit?: number;
  search?: string;
  schoolId?: string;
  sortBy?: 'name' | 'code' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

// ============================================================================
// RESPONSES
// ============================================================================

export interface SubjectListResponse {
  data: SubjectEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
}
