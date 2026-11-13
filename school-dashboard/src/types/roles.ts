/**
 * Roles Module - Type Definitions
 * Matches: nestjs-school-api-v1/src/modules/roles
 */

// ============================================
// ENUMS
// ============================================

export type RoleType =
  | 'Superadmin'
  | 'ITSupport'
  | 'Admin'
  | 'Manager'
  | 'ITSchool'
  | 'HR'
  | 'Teacher'
  | 'Student'
  | 'Parent'
  | 'Staff'
  | 'Guest'
  | 'Librarian'
  | 'Accountant'
  | 'Nurse'
  | 'CafeteriaStaff'
  | 'BusDriver'
  | 'Counselor'
  | 'Receptionist'
  | 'Security'
  | 'Auditor'
  | 'Developer'
  | 'Other';

// ============================================
// ENTITIES
// ============================================

export interface RoleEntity {
  id: string;
  name: string;
  description?: string;
  isSystem: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// DTOs
// ============================================

export interface CreateRoleDto {
  name: string;
  description?: string;
  isSystem: boolean;
}

export interface UpdateRoleDto extends Partial<Omit<CreateRoleDto, 'isSystem'>> {}

export interface QueryRolesDto {
  page?: number;
  limit?: number;
  search?: string;
  roleName?: string;
  showDeleted?: boolean;
  sortBy?: 'name' | 'isSystem' | 'isDeleted' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface RoleListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface RoleListResponse {
  data: RoleEntity[];
  meta: RoleListMeta;
}
