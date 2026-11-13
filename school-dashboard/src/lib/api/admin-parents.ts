import httpClient from './http-client';
import type { ParentAdminListResponse, ParentAdminQueryDto } from '@/types/admin-parents';
import type { FamilyIntelligenceResponse } from '@/types/family-intelligence';

const BASE_URL = '/parents';

export const adminParentsApi = {
  getAll: (params?: ParentAdminQueryDto) =>
    httpClient.get<ParentAdminListResponse>(BASE_URL, { params }),
  getIntelligence: (parentId: string) =>
    httpClient.get<FamilyIntelligenceResponse>(`${BASE_URL}/${parentId}/intelligence`),
};

