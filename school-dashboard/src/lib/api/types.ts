/**
 * Shared API types used by lib/api utilities.
 */

export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
  details?: Record<string, unknown> | unknown[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}
