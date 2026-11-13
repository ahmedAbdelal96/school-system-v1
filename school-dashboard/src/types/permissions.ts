/**
 * Permissions Module - Type Definitions
 * Matches: nestjs-school-api-v1/src/modules/permissions
 */

// ============================================
// ENTITIES
// ============================================

export interface PermissionEntity {
  id: string;
  name: string;
  nameAr: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// DTOs
// ============================================

export interface CreatePermissionDto {
  name: string;
  nameAr: string;
  description?: string;
}

export interface UpdatePermissionDto extends Partial<CreatePermissionDto> {}

export interface QueryPermissionsDto {
  page?: number;
  limit?: number;
  search?: string;
  permissionName?: string;
  sortBy?: 'name' | 'nameAr' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface PermissionListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PermissionListResponse {
  data: PermissionEntity[];
  meta: PermissionListMeta;
}
