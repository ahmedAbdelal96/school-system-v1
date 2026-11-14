/**
 * Users Module - Type Definitions
 * Matches: nestjs-school-api-v1/src/modules/users
 */

// ============================================
// ENUMS
// ============================================

export type UserStatus = 'Active' | 'Inactive' | 'Suspended' | 'Pending' | 'Locked' | 'Deleted';

// ============================================
// ENTITIES
// ============================================

export interface UserRoleEntity {
  id: string;
  name: string;
  description?: string;
  isSystem?: boolean;
}

export interface UserPermissionEntity {
  id: string;
  name: string;
  nameAr: string;
  description?: string;
}

export interface UserEntity {
  id: string;
  fullName: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  status: UserStatus;
  schoolId?: string;
  roleId?: string;
  role?: UserRoleEntity;
  permissions?: UserPermissionEntity[];
  lastLogin?: string;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// DTOs
// ============================================

export interface CreateUserDto {
  fullName: string;
  nameAr?: string;
  email: string;
  password: string;
  phone?: string;
  schoolId?: string;
  roleId?: string;
}

export interface UpdateUserDto {
  fullName?: string;
  nameAr?: string;
  email?: string;
  phone?: string;
}

export interface QueryUsersDto {
  page?: number;
  limit?: number;
  search?: string;
  status?: UserStatus;
  roleId?: string;
  schoolId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface AssignRoleDto {
  roleId: string;
}

export interface AssignPermissionsDto {
  permissionIds: string[];
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ResetPasswordDto {
  newPassword: string;
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface UserListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface UserListResponse {
  data: UserEntity[];
  meta: UserListMeta;
}
