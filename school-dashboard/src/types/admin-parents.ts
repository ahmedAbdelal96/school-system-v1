export interface ParentAdminEntity {
  id: string;
  userId: string;
  schoolId: string;
  relationship?: string | null;
  isDeleted: boolean;
  deletedAt?: string | null;
  deletedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  users?: {
    id: string;
    fullName: string;
    nameAr?: string | null;
    email?: string | null;
    phone?: string | null;
    avatar?: string | null;
  } | null;
}

export interface ParentAdminListResponse {
  data: ParentAdminEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ParentAdminQueryDto {
  studentId?: string;
  search?: string;
  relationship?: string;
  page?: number;
  limit?: number;
  sortBy?: 'fullName' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}
