/**
 * Library Types
 * Contract: nestjs-school-api-v1/src/modules/library
 */

export type BorrowStatus = 'borrowed' | 'returned' | 'overdue';
export type BookAvailability = 'available' | 'borrowed';

// ─── Book ──────────────────────────────────────────────────────────────────

export interface BookEntity {
  id: string;
  schoolId: string;
  title: string;
  titleAr?: string;
  author?: string;
  authorAr?: string;
  isbn: string;
  available: boolean;
  createdAt: string;
  updatedAt: string;
  // Optional computed/included fields
  borrowRecords?: BorrowRecordEntity[];
  borrowCount?: number;
  currentStatus?: BookAvailability;
}

export interface PaginatedBooksResponse {
  data: BookEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

// ─── Borrow Record ─────────────────────────────────────────────────────────

export interface BorrowRecordBook {
  id: string;
  title: string;
  titleAr?: string;
  author?: string;
  authorAr?: string;
  isbn: string;
}

export interface BorrowRecordStudent {
  id: string;
  studentCode?: string;
  fullName: string;
  nameAr?: string;
  avatar?: string;
  gradeLevel?: { name: string; nameAr?: string };
  class?: { name: string; nameAr?: string };
}

export interface BorrowRecordEntity {
  id: string;
  studentId: string;
  schoolId: string;
  bookId: string;
  borrowDate: string;
  expectedReturnDate?: string;
  returnDate?: string;
  renewCount: number;
  status: BorrowStatus;
  createdAt: string;
  updatedAt: string;
  // Nested relations
  book?: BorrowRecordBook;
  student?: BorrowRecordStudent;
  // Computed
  daysOverdue?: number;
  fineAmount?: number;
}

export interface PaginatedBorrowRecordsResponse {
  data: BorrowRecordEntity[];
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

// ─── Stats ─────────────────────────────────────────────────────────────────

export interface LibraryStatsEntity {
  totalBooks: number;
  availableBooks: number;
  borrowedBooks: number;
  overdueBooks: number;
  activeBorrowings: number;
  totalBorrowsAllTime: number;
  borrowRate: number;
  maxBorrowsPerStudent: number;
}

export interface TopBook {
  bookId: string;
  borrowCount: number;
  title: string;
  author: string;
}

export interface MonthlyTrend {
  month: number;
  count: number;
}

// ─── DTOs ──────────────────────────────────────────────────────────────────

export interface CreateBookDto {
  title: string;
  titleAr?: string;
  author?: string;
  authorAr?: string;
  isbn: string;
  available?: boolean;
}

export interface UpdateBookDto {
  title?: string;
  titleAr?: string;
  author?: string;
  authorAr?: string;
  isbn?: string;
  available?: boolean;
}

export interface QueryBooksDto {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  author?: string;
  isbn?: string;
  available?: boolean;
  includeBorrowCount?: boolean;
}

export interface BorrowBookDto {
  bookId: string;
  studentId?: string;
  borrowDate?: string;
  expectedReturnDate?: string;
}

export interface ReturnBookDto {
  returnDate?: string;
}

export interface RenewBookDto {
  additionalDays?: number; // 1–30, default 7
}

export interface QueryBorrowRecordsDto {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  studentId?: string;
  bookId?: string;
  status?: BorrowStatus;
}
