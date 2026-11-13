/**
 * Permissions API Client
 * Endpoints from nestjs-school-api-v1/src/modules/permissions/permissions.controller.ts
 * Access: Superadmin, ITSupport only
 * Note: DELETE is permanent (no soft delete)
 */

import httpClient from './http-client';
import type {
  PermissionEntity,
  PermissionListResponse,
  CreatePermissionDto,
  UpdatePermissionDto,
  QueryPermissionsDto,
} from '@/types/permissions';

const BASE_URL = '/permissions';

export const permissionsApi = {
  // GET all with pagination and filters
  getAll: (params?: QueryPermissionsDto) =>
    httpClient.get<PermissionListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<PermissionEntity>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: CreatePermissionDto) =>
    httpClient.post<PermissionEntity>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdatePermissionDto) =>
    httpClient.patch<PermissionEntity>(`${BASE_URL}/${id}`, data),

  // DELETE (permanent - no restore)
  delete: (id: string) =>
    httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),
};
