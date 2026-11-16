/**
 * Academic Years & Calendar Types
 * Based on backend DTOs
 */

// ============================================================================
// ENTITIES
// ============================================================================

export type AcademicLifecycleStatus =
  "draft" | "active" | "closed" | "archived";

export interface AcademicYearEntity {
  id: string;
  schoolId: string | null;
  name: string;
  nameAr?: string | null;
  startDate: string; // ISO Date String
  endDate: string; // ISO Date String
  status?: AcademicLifecycleStatus | string | null;
  schoolName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AcademicYear = AcademicYearEntity;

export interface AcademicTermEntity {
  id: string;
  academicYearId: string;
  name: string;
  nameAr?: string | null;
  startDate: string;
  endDate: string;
  status?: AcademicLifecycleStatus | string | null;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================================================
// DTOs
// ============================================================================

export interface CreateAcademicYearDto {
  schoolId: string;
  name: string;
  nameAr?: string;
  startDate: string;
  endDate: string;
  status?: AcademicLifecycleStatus;
}

export interface UpdateAcademicYearDto {
  name?: string;
  nameAr?: string;
  startDate?: string;
  endDate?: string;
  status?: AcademicLifecycleStatus;
}

export interface CreateAcademicTermDto {
  academicYearId: string;
  name: string;
  nameAr?: string;
  startDate: string;
  endDate: string;
  status?: AcademicLifecycleStatus;
}

export interface UpdateAcademicTermDto {
  name?: string;
  nameAr?: string;
  startDate?: string;
  endDate?: string;
  status?: AcademicLifecycleStatus;
}

// ============================================================================
// RESPONSES
// ============================================================================

export interface AcademicYearListResponse {
  data: AcademicYearEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}
