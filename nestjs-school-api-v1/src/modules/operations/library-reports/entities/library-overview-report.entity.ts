import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LibraryDetailsSortBy,
  LibraryDetailsSortOrder,
  LibraryOverviewStatusFilter,
  LibraryOverviewTimeGrain,
} from '../dto';

export type LibraryReportScope = 'school';
export type LibraryReportAlertLevel = 'info' | 'warning' | 'critical';

export class LibraryReportMetadataEntity {
  @ApiProperty()
  reportKey: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({ enum: ['school'], example: 'school' })
  scope: LibraryReportScope;

  @ApiProperty({ enum: LibraryOverviewTimeGrain })
  timeGrain: LibraryOverviewTimeGrain;

  @ApiProperty({ type: 'object', additionalProperties: true })
  filtersApplied: Record<string, unknown>;
}

export class LibraryReportAlertEntity {
  @ApiProperty({ enum: ['info', 'warning', 'critical'] })
  level: LibraryReportAlertLevel;

  @ApiProperty()
  code: string;

  @ApiProperty()
  message: string;
}

export class LibraryOverviewSummaryEntity {
  @ApiProperty()
  totalBooks: number;

  @ApiProperty()
  availableBooks: number;

  @ApiProperty()
  borrowedBooks: number;

  @ApiProperty()
  totalBorrowRecords: number;

  @ApiProperty()
  activeBorrowings: number;

  @ApiProperty()
  returnedBorrowings: number;

  @ApiProperty()
  overdueBorrowings: number;

  @ApiProperty()
  totalBorrowers: number;

  @ApiProperty()
  activeBorrowers: number;

  @ApiProperty()
  activeBorrowerCoverageRate: number;

  @ApiProperty()
  circulationRate: number;

  @ApiProperty()
  overdueRate: number;
}

export class LibraryOverviewTrendPointEntity {
  @ApiProperty()
  bucketKey: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  borrowed: number;

  @ApiProperty()
  returned: number;

  @ApiProperty()
  overdue: number;
}

export class LibraryStatusBreakdownEntity {
  @ApiProperty({ enum: LibraryOverviewStatusFilter })
  status: LibraryOverviewStatusFilter;

  @ApiProperty()
  count: number;

  @ApiProperty()
  percentage: number;
}

export class LibraryClassBreakdownEntity {
  @ApiProperty()
  classId: string;

  @ApiProperty()
  className: string;

  @ApiProperty()
  borrowCount: number;

  @ApiProperty()
  overdueCount: number;

  @ApiProperty()
  activeBorrowers: number;
}

export class LibraryBorrowerTypeBreakdownEntity {
  @ApiProperty()
  borrowerType: string;

  @ApiProperty()
  borrowCount: number;

  @ApiProperty()
  activeBorrowers: number;

  @ApiProperty()
  overdueCount: number;
}

export class LibraryOverviewBreakdownEntity {
  @ApiProperty({ type: () => [LibraryStatusBreakdownEntity] })
  byCategory: LibraryStatusBreakdownEntity[];

  @ApiProperty({ type: () => [LibraryClassBreakdownEntity] })
  byClass: LibraryClassBreakdownEntity[];

  @ApiProperty({ type: () => [LibraryBorrowerTypeBreakdownEntity] })
  byBorrowerType: LibraryBorrowerTypeBreakdownEntity[];
}

export class LibraryOverviewDetailRowEntity {
  @ApiProperty()
  borrowRecordId: string;

  @ApiProperty()
  bookId: string;

  @ApiProperty()
  bookTitle: string;

  @ApiProperty()
  studentId: string;

  @ApiProperty()
  studentName: string;

  @ApiPropertyOptional({ nullable: true })
  studentNameAr?: string | null;

  @ApiPropertyOptional({ nullable: true })
  studentCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  className?: string | null;

  @ApiPropertyOptional({ nullable: true })
  borrowerType?: string | null;

  @ApiProperty({ enum: LibraryOverviewStatusFilter })
  status: LibraryOverviewStatusFilter;

  @ApiProperty()
  borrowDate: string;

  @ApiPropertyOptional({ nullable: true })
  expectedReturnDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  returnDate?: string | null;

  @ApiProperty()
  daysOverdue: number;

  @ApiProperty()
  actionable: boolean;
}

export class LibraryOverviewDetailsPaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ enum: LibraryDetailsSortBy })
  sortBy: LibraryDetailsSortBy;

  @ApiProperty({ enum: LibraryDetailsSortOrder })
  sortOrder: LibraryDetailsSortOrder;
}

export class LibraryOverviewResponseEntity {
  @ApiProperty({ type: () => LibraryReportMetadataEntity })
  metadata: LibraryReportMetadataEntity;

  @ApiProperty({ type: () => LibraryOverviewSummaryEntity })
  summary: LibraryOverviewSummaryEntity;

  @ApiPropertyOptional({ type: () => [LibraryReportAlertEntity] })
  alerts?: LibraryReportAlertEntity[];
}

export class LibraryOverviewTrendResponseEntity extends LibraryOverviewResponseEntity {
  @ApiProperty({ type: () => [LibraryOverviewTrendPointEntity] })
  trend: LibraryOverviewTrendPointEntity[];
}

export class LibraryOverviewBreakdownResponseEntity extends LibraryOverviewResponseEntity {
  @ApiProperty({ type: () => LibraryOverviewBreakdownEntity })
  breakdown: LibraryOverviewBreakdownEntity;
}

export class LibraryOverviewDetailsResponseEntity extends LibraryOverviewResponseEntity {
  @ApiProperty({ type: () => [LibraryOverviewDetailRowEntity] })
  rows: LibraryOverviewDetailRowEntity[];

  @ApiProperty({ type: () => LibraryOverviewDetailsPaginationEntity })
  pagination: LibraryOverviewDetailsPaginationEntity;
}
