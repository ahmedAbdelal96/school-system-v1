/**
 * Schools API Client
 * Endpoints from nestjs-school-api-v1/src/modules/schools/schools.controller.ts
 * Access: Superadmin, ITSupport
 */

import httpClient from './http-client';
import type {
  SchoolEntity,
  SchoolEmailDomainPolicyResponse,
  SchoolListResponse,
  SchoolStats,
  CreateSchoolDto,
  UpdateSchoolDto,
  QuerySchoolsDto,
} from '@/types/schools';

const BASE_URL = '/schools';

export const schoolsApi = {
  // GET all with pagination and filters
  getAll: (params?: QuerySchoolsDto) =>
    httpClient.get<SchoolListResponse>(BASE_URL, { params }),

  // GET by ID
  getById: (id: string) =>
    httpClient.get<SchoolEntity>(`${BASE_URL}/${id}`),

  // GET school stats
  getStats: (id: string) =>
    httpClient.get<SchoolStats>(`${BASE_URL}/${id}/stats`),

  // GET school email-domain policy
  getEmailDomainPolicy: (id: string) =>
    httpClient.get<SchoolEmailDomainPolicyResponse>(`${BASE_URL}/${id}/email-domain-policy`),

  // POST create
  create: (data: CreateSchoolDto) =>
    httpClient.post<SchoolEntity>(BASE_URL, data),

  // PATCH update
  update: (id: string, data: UpdateSchoolDto) =>
    httpClient.patch<SchoolEntity>(`${BASE_URL}/${id}`, data),

  // DELETE (soft delete)
  delete: (id: string) =>
    httpClient.delete(`${BASE_URL}/${id}`),

  // PATCH restore
  restore: (id: string) =>
    httpClient.patch<SchoolEntity>(`${BASE_URL}/${id}/restore`),
};
