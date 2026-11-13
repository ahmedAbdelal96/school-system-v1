/**
 * Roles API Client
 * Endpoints from nestjs-school-api-v1/src/modules/roles/roles.controller.ts
 * Access: Superadmin, ITSupport (create/update/delete), Admin (read)
 */

import httpClient from './http-client';
import type {
  RoleEntity,
  RoleListResponse,
  CreateRoleDto,
  UpdateRoleDto,
  QueryRolesDto,
} from '@/types/roles';

const BASE_URL = '/roles';

export const rolesApi = {
  // GET all with pagination and filters
  getAll: (params?: QueryRolesDto) =>
    httpClient.get<RoleListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<RoleEntity>(`${BASE_URL}/${id}`),

  // POST create
  create: (data: CreateRoleDto) =>
    httpClient.post<RoleEntity>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateRoleDto) =>
    httpClient.patch<RoleEntity>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),
};
