/**
 * Classes API Client
 * Endpoints from nestjs-school-api-v1/src/modules/classes/classes.controller.ts
 * 
 * All endpoints require authentication and Admin/Superadmin/ITSupport roles
 */

import httpClient from './http-client';
import type {
  ClassWithRelations,
  CreateClassDto,
  UpdateClassDto,
  QueryClassesDto,
  ClassListResponse,
  ClassCollectionResponse,
  ClassResponse,
  ClassCapacity,
  TeacherClassListResponse,
  TeacherClassStudentsResponse,
} from '@/types/classes';

const BASE_URL = '/classes';
const MAX_CLASSES_PAGE_LIMIT = 100;

/**
 * Classes API
 * Provides all CRUD operations and helper endpoints for class management
 */
export const classesApi = {
  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  /**
   * Get all classes with pagination and filters
   * @param params - Query parameters for filtering and pagination
   * @returns Paginated list of classes with relations
   */
  getAll: (params?: QueryClassesDto) =>
    httpClient.get<ClassListResponse>(BASE_URL, {
      params: {
        ...params,
        limit:
          params?.limit && params.limit > MAX_CLASSES_PAGE_LIMIT
            ? MAX_CLASSES_PAGE_LIMIT
            : params?.limit,
      },
    }),

  /**
   * Get single class by ID with relations
   * @param id - Class ID
   * @returns Class with grade level info and student count
   */
  getById: (id: string) =>
    httpClient.get<ClassResponse>(`${BASE_URL}/${id}`),

  /**
   * Create new class
   * @param data - Class creation data
   * @returns Created class entity
   */
  create: (data: CreateClassDto) =>
    httpClient.post<ClassResponse>(BASE_URL, data),

  /**
   * Update existing class
   * @param id - Class ID
   * @param data - Partial update data
   * @returns Updated class entity
   */
  update: (id: string, data: UpdateClassDto) =>
    httpClient.patch<ClassResponse>(`${BASE_URL}/${id}`, data),

  /**
   * Soft delete class
   * @param id - Class ID
   * @returns Success message
   */
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  /**
   * Restore soft-deleted class
   * @param id - Class ID
   * @returns Restored class entity
   */
  restore: (id: string) =>
    httpClient.post<ClassWithRelations>(`${BASE_URL}/${id}/restore`),

  // =========================================================================
  // QUERY OPERATIONS (Helper Endpoints)
  // =========================================================================

  /**
   * Get all classes for a specific school
   * @param schoolId - School ID
   * @returns List of classes for the school
   */
  getBySchool: (schoolId: string) =>
    httpClient.get<ClassCollectionResponse>(`${BASE_URL}/school/${schoolId}`),

  /**
   * Get all classes for a specific grade level
   * @param gradeLevelId - Grade Level ID
   * @returns List of classes for the grade level
   */
  getByGradeLevel: (gradeLevelId: string) =>
    httpClient.get<ClassCollectionResponse>(`${BASE_URL}/grade-level/${gradeLevelId}`),

  /**
   * Get classes assigned to the authenticated teacher
   */
  getTeacherClasses: () =>
    httpClient.get<TeacherClassListResponse>('/class-subjects/teacher/me/classes'),

  /**
   * Get students in a class assigned to the authenticated teacher
   */
  getTeacherClassStudents: (classId: string) =>
    httpClient.get<TeacherClassStudentsResponse>(`/teachers/me/classes/${classId}/students`),

  // =========================================================================
  // CAPACITY OPERATIONS
  // =========================================================================

  /**
   * Check class capacity information
   * @param id - Class ID
   * @returns Capacity details (current, max, min, available slots, etc.)
   */
  checkCapacity: (id: string) =>
    httpClient.get<ClassCapacity>(`${BASE_URL}/${id}/capacity`),

  /**
   * Check if class can accept additional students
   * @param id - Class ID
   * @param count - Number of students to check (default: 1)
   * @returns Boolean indicating if class can accept students
   */
  canAcceptStudents: (id: string, count?: number) =>
    httpClient.get<{ canAccept: boolean }>(
      `${BASE_URL}/${id}/can-accept-students`,
      { params: { count } }
    ),

  /**
   * Check if user has access to a class
   * @param id - Class ID
   * @param schoolId - School ID
   * @returns Boolean indicating access permission
   */
  checkAccess: (id: string, schoolId: string) =>
    httpClient.get<{ hasAccess: boolean }>(
      `${BASE_URL}/${id}/check-access`,
      { params: { schoolId } }
    ),
};
