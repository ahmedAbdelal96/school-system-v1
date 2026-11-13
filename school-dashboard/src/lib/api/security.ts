import httpClient from './http-client';
import type {
  PaginatedLockedUsersEntity,
  PaginatedSecurityFailedLoginsEntity,
  QueryLockedUsersDto,
  QuerySecurityFailedLoginsDto,
  SecurityOverviewEntity,
} from '@/types/security';

const BASE_URL = '/security';

export const securityApi = {
  getOverview: () => httpClient.get<SecurityOverviewEntity>(`${BASE_URL}/overview`),

  getFailedLogins: (params?: QuerySecurityFailedLoginsDto) =>
    httpClient.get<PaginatedSecurityFailedLoginsEntity>(`${BASE_URL}/failed-logins`, { params }),

  getLockedUsers: (params?: QueryLockedUsersDto) =>
    httpClient.get<PaginatedLockedUsersEntity>(`${BASE_URL}/locked-users`, { params }),

  unlockUser: (userId: string) =>
    httpClient.patch<{ message: string }>(`${BASE_URL}/users/${userId}/unlock`),
};
