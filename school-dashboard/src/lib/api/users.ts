/**
 * Users API Client
 * Endpoints from nestjs-school-api-v1/src/modules/users/users.controller.ts
 */

import httpClient from './http-client';
import type {
  UserEntity,
  UserListResponse,
  CreateUserDto,
  UpdateUserDto,
  QueryUsersDto,
  AssignRoleDto,
  AssignPermissionsDto,
} from '@/types/users';

const BASE_URL = '/users';

export const usersApi = {
  // GET all with pagination and filters
  getAll: (params?: QueryUsersDto) =>
    httpClient.get<UserListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<{ success: boolean; data: UserEntity }>(`${BASE_URL}/${id}`),

  // GET stats dashboard
  getStats: () =>
    httpClient.get(`${BASE_URL}/stats/dashboard`),

  // POST create
  create: (data: CreateUserDto) =>
    httpClient.post<{ success: boolean; data: UserEntity; message: string }>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateUserDto) =>
    httpClient.patch<{ success: boolean; data: UserEntity }>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // PATCH restore
  restore: (id: string) =>
    httpClient.patch<{ success: boolean; data: UserEntity }>(`${BASE_URL}/${id}/restore`),

  // POST assign role
  assignRole: (id: string, data: AssignRoleDto) =>
    httpClient.post<{ success: boolean; data: UserEntity }>(`${BASE_URL}/${id}/role`, data),

  // POST assign permissions
  assignPermissions: (id: string, data: AssignPermissionsDto) =>
    httpClient.post(`${BASE_URL}/${id}/permissions`, data),

  // PATCH change my password (the API intentionally does not accept a target id)
  changeMyPassword: (
    currentPassword: string,
    newPassword: string,
    confirmPassword = newPassword,
  ) =>
    httpClient.patch(`${BASE_URL}/me/password`, {
      currentPassword,
      newPassword,
      confirmPassword,
    }),

  // POST reset password (superadmin)
  resetPassword: (id: string, newPassword: string) =>
    httpClient.post(`${BASE_URL}/${id}/reset-password`, { newPassword }),

  // POST bulk delete
  bulkDelete: (ids: string[]) =>
    httpClient.post(`${BASE_URL}/bulk-delete`, { ids }),

  // POST bulk update status
  bulkUpdateStatus: (ids: string[], status: string) =>
    httpClient.post(`${BASE_URL}/bulk-update-status`, { ids, status }),
};
