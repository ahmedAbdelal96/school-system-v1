export interface SecurityOverviewEntity {
  failedLoginsLast24Hours: number;
  failedLoginsLastHour: number;
  uniqueFailedIpsLast24Hours: number;
  lockedUsersCount: number;
  activeSessionsCount: number;
  twoFactorEnabledUsersCount: number;
}

export interface SecurityFailedLoginEntity {
  id: number;
  email: string | null;
  ipAddress: string | null;
  failureReason: string | null;
  attemptedAt: string | null;
}

export interface LockedUserEntity {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  failedAttempts: number;
  lastLogin: string | null;
}

export interface PaginatedSecurityFailedLoginsEntity {
  data: SecurityFailedLoginEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface PaginatedLockedUsersEntity {
  data: LockedUserEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface QuerySecurityFailedLoginsDto {
  page?: number;
  limit?: number;
  search?: string;
  email?: string;
  ipAddress?: string;
  startDate?: string;
  endDate?: string;
}

export interface QueryLockedUsersDto {
  page?: number;
  limit?: number;
  search?: string;
}
