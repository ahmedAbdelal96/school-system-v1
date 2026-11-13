/**
 * Schools Module - Type Definitions
 * Matches: nestjs-school-api-v1/src/modules/schools
 */

// ============================================
// ENUMS
// ============================================

export type SchoolStatus = 'Active' | 'Inactive' | 'Deleted';
export type SchoolType = 'Public' | 'Private' | 'International';
export type EmailDomainPolicy = 'OFF' | 'STRICT_ALLOWED' | 'AUTO_APPEND_PRIMARY';

// ============================================
// ENTITIES
// ============================================

export interface SchoolEntity {
  id: string;
  name: string;
  nameAr: string;
  type?: SchoolType;
  address?: string;
  phone?: string;
  countryCode?: string;
  email?: string;
  website?: string;
  currency: string;
  currencyLocked?: boolean;
  status: SchoolStatus;
  logo?: string;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolStats {
  schoolId: string;
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    totalUsers: number;
  };
}

export interface SchoolEmailDomainItem {
  domain: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface SchoolEmailDomainPolicyResponse {
  schoolId: string;
  emailDomainPolicy: EmailDomainPolicy;
  enforceForSchoolUsers: boolean;
  primaryDomain: string | null;
  domains: SchoolEmailDomainItem[];
}

// ============================================
// DTOs
// ============================================

export interface CreateSchoolDto {
  name: string;
  nameAr: string;
  type?: SchoolType;
  address?: string;
  phone?: string;
  countryCode?: string;
  email?: string;
  website?: string;
  currency?: string;
  status?: SchoolStatus;
  logo?: string;
}

export interface UpdateSchoolDto extends Partial<CreateSchoolDto> {}

export interface QuerySchoolsDto {
  page?: number;
  limit?: number;
  search?: string;
  status?: SchoolStatus;
  type?: SchoolType;
  sortBy?: 'name' | 'status' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

// ============================================
// RESPONSE TYPES
// ============================================

export interface SchoolListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface SchoolListResponse {
  data: SchoolEntity[];
  meta: SchoolListMeta;
}
