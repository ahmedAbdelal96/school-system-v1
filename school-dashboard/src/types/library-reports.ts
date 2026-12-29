export type LibraryOverviewTimeGrain = 'day' | 'week' | 'month';
export type LibraryOverviewStatusFilter = 'borrowed' | 'returned' | 'overdue';
export type LibraryDetailsSortBy =
  | 'borrowDate'
  | 'expectedReturnDate'
  | 'daysOverdue'
  | 'status';
export type LibraryDetailsSortOrder = 'asc' | 'desc';
export type LibraryReportScope = 'school';
export type LibraryReportAlertLevel = 'info' | 'warning' | 'critical';

export interface QueryLibraryOverviewDto {
  schoolId?: string;
  bookId?: string;
  classId?: string;
  status?: LibraryOverviewStatusFilter;
  dateFrom: string;
  dateTo: string;
  timeGrain?: LibraryOverviewTimeGrain;
  page?: number;
  limit?: number;
  sortBy?: LibraryDetailsSortBy;
  sortOrder?: LibraryDetailsSortOrder;
}

export interface LibraryReportMetadata {
  reportKey: string;
  generatedAt: string;
  scope: LibraryReportScope;
  timeGrain: LibraryOverviewTimeGrain;
  filtersApplied: Record<string, unknown>;
}

export interface LibraryReportAlert {
  level: LibraryReportAlertLevel;
  code: string;
  message: string;
}

export interface LibraryOverviewSummary {
  totalBooks: number;
  availableBooks: number;
  borrowedBooks: number;
  totalBorrowRecords: number;
  activeBorrowings: number;
  returnedBorrowings: number;
  overdueBorrowings: number;
  totalBorrowers: number;
  activeBorrowers: number;
  activeBorrowerCoverageRate: number;
  circulationRate: number;
  overdueRate: number;
}

export interface LibraryOverviewTrendPoint {
  bucketKey: string;
  label: string;
  borrowed: number;
  returned: number;
  overdue: number;
}

export interface LibraryStatusBreakdown {
  status: LibraryOverviewStatusFilter;
  count: number;
  percentage: number;
}

export interface LibraryClassBreakdown {
  classId: string;
  className: string;
  borrowCount: number;
  overdueCount: number;
  activeBorrowers: number;
}

export interface LibraryBorrowerTypeBreakdown {
  borrowerType: string;
  borrowCount: number;
  activeBorrowers: number;
  overdueCount: number;
}

export interface LibraryOverviewBreakdown {
  byCategory: LibraryStatusBreakdown[];
  byClass: LibraryClassBreakdown[];
  byBorrowerType: LibraryBorrowerTypeBreakdown[];
}

export interface LibraryOverviewDetailRow {
  borrowRecordId: string;
  bookId: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  studentNameAr?: string | null;
  studentCode?: string | null;
  className?: string | null;
  borrowerType?: string | null;
  status: LibraryOverviewStatusFilter;
  borrowDate: string;
  expectedReturnDate?: string | null;
  returnDate?: string | null;
  daysOverdue: number;
  actionable: boolean;
}

export interface LibraryOverviewDetailsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: LibraryDetailsSortBy;
  sortOrder: LibraryDetailsSortOrder;
}

export interface LibraryOverviewResponse {
  metadata: LibraryReportMetadata;
  summary: LibraryOverviewSummary;
  alerts?: LibraryReportAlert[];
}

export interface LibraryOverviewTrendResponse extends LibraryOverviewResponse {
  trend: LibraryOverviewTrendPoint[];
}

export interface LibraryOverviewBreakdownResponse extends LibraryOverviewResponse {
  breakdown: LibraryOverviewBreakdown;
}

export interface LibraryOverviewDetailsResponse extends LibraryOverviewResponse {
  rows: LibraryOverviewDetailRow[];
  pagination: LibraryOverviewDetailsPagination;
}
