/**
 * Classes Module Types
 * Based on backend DTOs from nestjs-school-api-v1/src/modules/classes/
 * 
 * IMPORTANT: Field names match exact API response structure
 * - gradeLevels (plural) - relation from API
 * - studentCount - computed field from API
 */

import type { StudentEntity } from './students';

// ============================================================================
// ENTITIES
// ============================================================================

/**
 * Class Entity
 * Matches backend ClassEntity from class.entity.ts
 */
export interface ClassEntity {
  id: string;
  schoolId: string;
  name: string;
  nameAr?: string | null;
  gradeLevelId: string;
  maxStudents?: number | null;
  minStudents?: number | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Class with Relations
 * Includes grade level info and student count
 * Matches backend ClassWithRelationsEntity
 */
export interface ClassWithRelations extends ClassEntity {
  gradeLevels?: {
    id: string;
    name: string;
    nameAr?: string | null;
    code: string;
  };
  studentCount?: number;
  subjectsCount?: number;
}

/**
 * Class Capacity Information
 * Matches backend ClassCapacityCheckEntity
 */
export interface ClassCapacity {
  currentStudents: number;
  maxStudents: number;
  minStudents: number;
  availableSlots: number;
  isFull: boolean;
  meetsMinimum: boolean;
}

// ============================================================================
// REQUEST DTOs
// ============================================================================

/**
 * Create Class DTO
 * Matches backend CreateClassDto
 */
export interface CreateClassDto {
  schoolId: string;
  name: string;
  nameAr?: string;
  gradeLevelId: string;
  maxStudents?: number;
  minStudents?: number;
}

/**
 * Update Class DTO
 * All fields optional for partial updates
 * Matches backend UpdateClassDto
 */
export interface UpdateClassDto {
  name?: string;
  nameAr?: string;
  gradeLevelId?: string;
  maxStudents?: number;
  minStudents?: number;
}

/**
 * Query Classes DTO
 * For filtering and pagination
 * Matches backend QueryClassesDto
 */
export interface QueryClassesDto {
  page?: number;
  limit?: number;
  search?: string;
  schoolId?: string;
  gradeLevelId?: string;
  sortBy?: 'name' | 'nameAr' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

// ============================================================================
// RESPONSE DTOs
// ============================================================================

/**
 * Paginated Classes Response
 * Matches backend PaginatedClassesResponse
 */
export interface ClassListResponse {
  data: ClassWithRelations[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Standard envelope returned by the non-paginated class lookup endpoints. */
export interface ClassCollectionResponse {
  success: boolean;
  data: ClassWithRelations[];
  message: string;
}

/**
 * Teacher class list response
 */
export type TeacherClassListResponse = ClassWithRelations[];

/**
 * Teacher class roster response
 */
export interface TeacherClassStudentsResponse {
  success: boolean;
  data: StudentEntity[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  message: string;
}

/**
 * Single Class Response
 * Standard API response wrapper
 */
export interface ClassResponse {
  success: boolean;
  data: ClassWithRelations;
  message: string;
}

/**
 * Capacity Check Response
 */
export interface CapacityResponse {
  success: boolean;
  data: ClassCapacity;
  message: string;
}
