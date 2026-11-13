/**
 * Library API Client
 * Contract: nestjs-school-api-v1/src/modules/library
 * Base path: /library
 */

import httpClient from './http-client';
import type {
  BookEntity,
  PaginatedBooksResponse,
  BorrowRecordEntity,
  PaginatedBorrowRecordsResponse,
  LibraryStatsEntity,
  TopBook,
  MonthlyTrend,
  CreateBookDto,
  UpdateBookDto,
  QueryBooksDto,
  BorrowBookDto,
  ReturnBookDto,
  RenewBookDto,
  QueryBorrowRecordsDto,
} from '@/types/library';

const BASE = '/library';

export const libraryApi = {
  // ─── Books ────────────────────────────────────────────────────────────────

  /** POST /library/books — Admin only */
  createBook: (data: CreateBookDto) =>
    httpClient.post<BookEntity>(`${BASE}/books`, data),

  /** GET /library/books — All roles */
  getBooks: (params?: QueryBooksDto) =>
    httpClient.get<PaginatedBooksResponse>(`${BASE}/books`, { params }),

  /** GET /library/books/:id */
  getBook: (id: string) =>
    httpClient.get<BookEntity>(`${BASE}/books/${id}`),

  /** PUT /library/books/:id — Admin only */
  updateBook: (id: string, data: UpdateBookDto) =>
    httpClient.put<BookEntity>(`${BASE}/books/${id}`, data),

  /** PUT /library/books/:id/status — Admin only */
  updateBookStatus: (id: string, available: boolean) =>
    httpClient.put<BookEntity>(`${BASE}/books/${id}/status`, { available }),

  /** DELETE /library/books/:id — Admin only */
  deleteBook: (id: string) =>
    httpClient.delete<void>(`${BASE}/books/${id}`),

  // ─── Borrowing ────────────────────────────────────────────────────────────

  /** POST /library/borrow — Admin only */
  borrowBook: (data: BorrowBookDto) =>
    httpClient.post<BorrowRecordEntity>(`${BASE}/borrow`, data),

  /** PUT /library/return/:recordId — Admin only */
  returnBook: (recordId: string, data?: ReturnBookDto) =>
    httpClient.put<BorrowRecordEntity>(`${BASE}/return/${recordId}`, data ?? {}),

  /** PUT /library/renew/:recordId — Admin only */
  renewBook: (recordId: string, data?: RenewBookDto) =>
    httpClient.put<BorrowRecordEntity>(`${BASE}/renew/${recordId}`, data ?? {}),

  /** GET /library/borrowings — Admin only */
  getBorrowings: (params?: QueryBorrowRecordsDto) =>
    httpClient.get<PaginatedBorrowRecordsResponse>(`${BASE}/borrowings`, { params }),

  // ─── Student / Personal ───────────────────────────────────────────────────

  /** GET /library/my-borrowings — All authenticated users */
  getMyBorrowings: () =>
    httpClient.get<BorrowRecordEntity[]>(`${BASE}/my-borrowings`),

  /** GET /library/student/:studentId/borrowings — Admin + Parent */
  getStudentBorrowings: (studentId: string) =>
    httpClient.get<BorrowRecordEntity[]>(`${BASE}/student/${studentId}/borrowings`),

  // ─── Stats & Reports ──────────────────────────────────────────────────────

  /** GET /library/stats — Admin only */
  getStats: () =>
    httpClient.get<LibraryStatsEntity>(`${BASE}/stats`),

  /** GET /library/overdue — Admin only */
  getOverdue: () =>
    httpClient.get<BorrowRecordEntity[]>(`${BASE}/overdue`),

  /** GET /library/top-books?limit=10 — Admin only */
  getTopBooks: (limit = 10) =>
    httpClient.get<TopBook[]>(`${BASE}/top-books`, { params: { limit } }),

  /** GET /library/monthly-trend?year — Admin only */
  getMonthlyTrend: (year?: number) =>
    httpClient.get<MonthlyTrend[]>(`${BASE}/monthly-trend`, {
      params: year ? { year } : undefined,
    }),

  /** POST /library/sync-overdue — Admin only */
  syncOverdue: () =>
    httpClient.post<{ updated: number }>(`${BASE}/sync-overdue`, {}),
};
