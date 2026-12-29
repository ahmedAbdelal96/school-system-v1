import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  LibraryDetailsSortBy,
  LibraryDetailsSortOrder,
  LibraryOverviewStatusFilter,
  LibraryOverviewTimeGrain,
  QueryLibraryOverviewDto,
} from './dto';
import {
  LibraryClassBreakdownEntity,
  LibraryOverviewBreakdownEntity,
  LibraryOverviewBreakdownResponseEntity,
  LibraryOverviewDetailRowEntity,
  LibraryOverviewDetailsResponseEntity,
  LibraryOverviewResponseEntity,
  LibraryOverviewSummaryEntity,
  LibraryOverviewTrendPointEntity,
  LibraryOverviewTrendResponseEntity,
  LibraryReportAlertEntity,
  LibraryReportMetadataEntity,
  LibraryStatusBreakdownEntity,
  LibraryBorrowerTypeBreakdownEntity,
} from './entities';

type InternalBorrowRow = {
  borrowRecordId: string;
  bookId: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  studentNameAr: string | null;
  studentCode: string | null;
  classId: string | null;
  className: string | null;
  borrowerType: string;
  status: LibraryOverviewStatusFilter;
  borrowDate: Date;
  expectedReturnDate: Date | null;
  returnDate: Date | null;
  daysOverdue: number;
  actionable: boolean;
};

type InternalContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  statusFilter?: LibraryOverviewStatusFilter;
  timeGrain: LibraryOverviewTimeGrain;
  sortBy: LibraryDetailsSortBy;
  sortOrder: LibraryDetailsSortOrder;
  page: number;
  limit: number;
  rows: InternalBorrowRow[];
  totalBooks: number;
  availableBooks: number;
  totalActiveStudents: number;
};

@Injectable()
export class LibraryReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(LibraryReportsService.name);
  }

  async getOverview(
    query: QueryLibraryOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<LibraryOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'library-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryLibraryOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<LibraryOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'library-overview-trend'),
      summary,
      trend: this.buildTrend(context.rows, context.timeGrain),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryLibraryOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<LibraryOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'library-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context.rows),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QueryLibraryOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<LibraryOverviewDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    const candidateRows = context.statusFilter
      ? context.rows
      : context.rows.filter((row) => row.actionable);
    const rows = this.sortRows(candidateRows, context.sortBy, context.sortOrder);
    const total = rows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'library-overview-details'),
      summary,
      rows: rows.slice(start, start + context.limit).map((row) => this.toDetailEntity(row)),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages,
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QueryLibraryOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<InternalContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const { dateFrom, dateTo } = this.resolveDateRange(query);

    const booksWhere: Prisma.LibraryBooksWhereInput = {
      schoolId,
      ...(query.bookId ? { id: query.bookId } : {}),
    };

    const borrowWhere: Prisma.BorrowRecordsWhereInput = {
      schoolId,
      borrowDate: {
        gte: dateFrom,
        lte: dateTo,
      },
      ...(query.bookId ? { bookId: query.bookId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.classId
        ? {
            students: {
              classId: query.classId,
            },
          }
        : {}),
    };

    const [totalBooks, availableBooks, totalActiveStudents, records] = await Promise.all([
      this.prisma.libraryBooks.count({ where: booksWhere }),
      this.prisma.libraryBooks.count({ where: { ...booksWhere, available: true } }),
      this.prisma.students.count({
        where: {
          schoolId,
          isDeleted: false,
        },
      }),
      this.prisma.borrowRecords.findMany({
        where: borrowWhere,
        select: {
          id: true,
          bookId: true,
          studentId: true,
          status: true,
          borrowDate: true,
          expectedReturnDate: true,
          returnDate: true,
          libraryBooks: {
            select: {
              title: true,
            },
          },
          students: {
            select: {
              id: true,
              studentCode: true,
              classId: true,
              users: {
                select: {
                  fullName: true,
                  nameAr: true,
                },
              },
              classes: {
                select: {
                  name: true,
                },
              },
              gradeLevels: {
                select: {
                  stage: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const rows: InternalBorrowRow[] = records
      .filter((r) => r.id && r.bookId && r.studentId && r.borrowDate && r.status)
      .map((row) => {
        const now = new Date();
        const expected = row.expectedReturnDate ? new Date(row.expectedReturnDate) : null;
        const isActive = row.status === 'borrowed' || row.status === 'overdue';
        const daysOverdue =
          isActive && expected && now > expected
            ? Math.floor((now.getTime() - expected.getTime()) / 86_400_000)
            : 0;

        const normalizedStatus = this.normalizeStatus(
          row.status ?? LibraryOverviewStatusFilter.Borrowed,
        );
        const borrowerType = (row.students?.gradeLevels?.stage || 'Unknown').toString();

        return {
          borrowRecordId: row.id,
          bookId: row.bookId as string,
          bookTitle: row.libraryBooks?.title || 'Unknown Book',
          studentId: row.studentId as string,
          studentName: row.students?.users?.fullName || 'Unknown Student',
          studentNameAr: row.students?.users?.nameAr || null,
          studentCode: row.students?.studentCode || null,
          classId: row.students?.classId || null,
          className: row.students?.classes?.name || null,
          borrowerType,
          status: normalizedStatus,
          borrowDate: new Date(row.borrowDate as Date),
          expectedReturnDate: expected,
          returnDate: row.returnDate ? new Date(row.returnDate) : null,
          daysOverdue,
          actionable:
            normalizedStatus === LibraryOverviewStatusFilter.Overdue ||
            normalizedStatus === LibraryOverviewStatusFilter.Borrowed,
        };
      });

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
      },
      statusFilter: query.status,
      timeGrain: query.timeGrain ?? LibraryOverviewTimeGrain.Day,
      sortBy: query.sortBy ?? LibraryDetailsSortBy.DaysOverdue,
      sortOrder: query.sortOrder ?? LibraryDetailsSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      rows,
      totalBooks,
      availableBooks,
      totalActiveStudents,
    };
  }

  private buildSummary(context: InternalContext): LibraryOverviewSummaryEntity {
    const rows = context.rows;

    const totalBorrowRecords = rows.length;
    const activeBorrowings = rows.filter(
      (r) =>
        r.status === LibraryOverviewStatusFilter.Borrowed ||
        r.status === LibraryOverviewStatusFilter.Overdue,
    ).length;
    const returnedBorrowings = rows.filter(
      (r) => r.status === LibraryOverviewStatusFilter.Returned,
    ).length;
    const overdueBorrowings = rows.filter(
      (r) => r.status === LibraryOverviewStatusFilter.Overdue,
    ).length;

    const borrowerSet = new Set(rows.map((r) => r.studentId));
    const activeBorrowerSet = new Set(
      rows
        .filter(
          (r) =>
            r.status === LibraryOverviewStatusFilter.Borrowed ||
            r.status === LibraryOverviewStatusFilter.Overdue,
        )
        .map((r) => r.studentId),
    );

    const totalBooks = context.totalBooks;
    const availableBooks = context.availableBooks;
    const borrowedBooks = Math.max(totalBooks - availableBooks, 0);

    const activeBorrowerCoverageRate =
      context.totalActiveStudents === 0
        ? 0
        : this.toPercent((activeBorrowerSet.size / context.totalActiveStudents) * 100);

    const circulationRate =
      totalBooks === 0 ? 0 : this.toPercent((borrowedBooks / totalBooks) * 100);

    const overdueRate =
      activeBorrowings === 0 ? 0 : this.toPercent((overdueBorrowings / activeBorrowings) * 100);

    return {
      totalBooks,
      availableBooks,
      borrowedBooks,
      totalBorrowRecords,
      activeBorrowings,
      returnedBorrowings,
      overdueBorrowings,
      totalBorrowers: borrowerSet.size,
      activeBorrowers: activeBorrowerSet.size,
      activeBorrowerCoverageRate,
      circulationRate,
      overdueRate,
    };
  }

  private buildTrend(
    rows: InternalBorrowRow[],
    timeGrain: LibraryOverviewTimeGrain,
  ): LibraryOverviewTrendPointEntity[] {
    const buckets = new Map<string, { borrowed: number; returned: number; overdue: number }>();

    for (const row of rows) {
      const key = this.getBucketKey(row.borrowDate, timeGrain);
      const bucket = buckets.get(key) ?? { borrowed: 0, returned: 0, overdue: 0 };

      if (row.status === LibraryOverviewStatusFilter.Borrowed) bucket.borrowed += 1;
      if (row.status === LibraryOverviewStatusFilter.Returned) bucket.returned += 1;
      if (row.status === LibraryOverviewStatusFilter.Overdue) bucket.overdue += 1;

      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucket]) => ({
        bucketKey,
        label: this.getBucketLabel(bucketKey, timeGrain),
        borrowed: bucket.borrowed,
        returned: bucket.returned,
        overdue: bucket.overdue,
      }));
  }

  private buildBreakdown(rows: InternalBorrowRow[]): LibraryOverviewBreakdownEntity {
    const byCategoryMap = new Map<LibraryOverviewStatusFilter, number>();
    const byClassMap = new Map<
      string,
      { className: string; borrowCount: number; overdueCount: number; borrowers: Set<string> }
    >();
    const byBorrowerTypeMap = new Map<
      string,
      { borrowCount: number; overdueCount: number; borrowers: Set<string> }
    >();

    for (const row of rows) {
      byCategoryMap.set(row.status, (byCategoryMap.get(row.status) || 0) + 1);

      if (row.classId) {
        const classItem = byClassMap.get(row.classId) || {
          className: row.className || 'Unknown Class',
          borrowCount: 0,
          overdueCount: 0,
          borrowers: new Set<string>(),
        };
        classItem.borrowCount += 1;
        if (row.status === LibraryOverviewStatusFilter.Overdue) classItem.overdueCount += 1;
        classItem.borrowers.add(row.studentId);
        byClassMap.set(row.classId, classItem);
      }

      const borrowerTypeItem = byBorrowerTypeMap.get(row.borrowerType) || {
        borrowCount: 0,
        overdueCount: 0,
        borrowers: new Set<string>(),
      };
      borrowerTypeItem.borrowCount += 1;
      if (row.status === LibraryOverviewStatusFilter.Overdue) borrowerTypeItem.overdueCount += 1;
      borrowerTypeItem.borrowers.add(row.studentId);
      byBorrowerTypeMap.set(row.borrowerType, borrowerTypeItem);
    }

    const total = rows.length || 1;

    const byCategory: LibraryStatusBreakdownEntity[] = [
      LibraryOverviewStatusFilter.Borrowed,
      LibraryOverviewStatusFilter.Returned,
      LibraryOverviewStatusFilter.Overdue,
    ].map((status) => {
      const count = byCategoryMap.get(status) || 0;
      return {
        status,
        count,
        percentage: this.toPercent((count / total) * 100),
      };
    });

    const byClass: LibraryClassBreakdownEntity[] = Array.from(byClassMap.entries())
      .map(([classId, value]) => ({
        classId,
        className: value.className,
        borrowCount: value.borrowCount,
        overdueCount: value.overdueCount,
        activeBorrowers: value.borrowers.size,
      }))
      .sort((a, b) => b.borrowCount - a.borrowCount);

    const byBorrowerType: LibraryBorrowerTypeBreakdownEntity[] = Array.from(
      byBorrowerTypeMap.entries(),
    )
      .map(([borrowerType, value]) => ({
        borrowerType,
        borrowCount: value.borrowCount,
        activeBorrowers: value.borrowers.size,
        overdueCount: value.overdueCount,
      }))
      .sort((a, b) => b.borrowCount - a.borrowCount);

    return {
      byCategory,
      byClass,
      byBorrowerType,
    };
  }

  private sortRows(
    rows: InternalBorrowRow[],
    sortBy: LibraryDetailsSortBy,
    sortOrder: LibraryDetailsSortOrder,
  ): InternalBorrowRow[] {
    const direction = sortOrder === LibraryDetailsSortOrder.Asc ? 1 : -1;

    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case LibraryDetailsSortBy.Status:
          return a.status.localeCompare(b.status) * direction;
        case LibraryDetailsSortBy.BorrowDate:
          return (a.borrowDate.getTime() - b.borrowDate.getTime()) * direction;
        case LibraryDetailsSortBy.ExpectedReturnDate:
          return (
            ((a.expectedReturnDate?.getTime() || 0) - (b.expectedReturnDate?.getTime() || 0)) *
            direction
          );
        case LibraryDetailsSortBy.DaysOverdue:
        default:
          return (a.daysOverdue - b.daysOverdue) * direction;
      }
    });
  }

  private toDetailEntity(row: InternalBorrowRow): LibraryOverviewDetailRowEntity {
    return {
      borrowRecordId: row.borrowRecordId,
      bookId: row.bookId,
      bookTitle: row.bookTitle,
      studentId: row.studentId,
      studentName: row.studentName,
      studentNameAr: row.studentNameAr,
      studentCode: row.studentCode,
      className: row.className,
      borrowerType: row.borrowerType,
      status: row.status,
      borrowDate: row.borrowDate.toISOString().slice(0, 10),
      expectedReturnDate: row.expectedReturnDate
        ? row.expectedReturnDate.toISOString().slice(0, 10)
        : null,
      returnDate: row.returnDate ? row.returnDate.toISOString().slice(0, 10) : null,
      daysOverdue: row.daysOverdue,
      actionable: row.actionable,
    };
  }

  private buildAlerts(summary: LibraryOverviewSummaryEntity): LibraryReportAlertEntity[] {
    const alerts: LibraryReportAlertEntity[] = [];

    if (summary.totalBooks === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_LIBRARY_BOOKS',
        message: 'No library books matched the selected filters.',
      });
      return alerts;
    }

    if (summary.overdueBorrowings > 0) {
      alerts.push({
        level: summary.overdueBorrowings > 20 ? 'critical' : 'warning',
        code: 'OVERDUE_BOOKS_PRESENT',
        message: `${summary.overdueBorrowings} overdue borrowings require action.`,
      });
    }

    if (summary.activeBorrowerCoverageRate < 30 && summary.activeBorrowings > 0) {
      alerts.push({
        level: 'warning',
        code: 'LOW_ACTIVE_BORROWER_COVERAGE',
        message: `Active borrower coverage is ${summary.activeBorrowerCoverageRate.toFixed(1)}%.`,
      });
    }

    if (summary.circulationRate > 90) {
      alerts.push({
        level: 'warning',
        code: 'HIGH_CIRCULATION_LOAD',
        message: `Inventory circulation reached ${summary.circulationRate.toFixed(1)}%.`,
      });
    }

    return alerts;
  }

  private buildMetadata(context: InternalContext, reportKey: string): LibraryReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private resolveSchoolScope(
    requestedSchoolId: string | undefined,
    user: any,
    currentSchoolId?: string,
  ): string {
    const effectiveSchoolId = requestedSchoolId || currentSchoolId || user?.schoolId;
    if (!effectiveSchoolId) {
      throw new BadRequestException('School scope is required for library reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private resolveDateRange(query: QueryLibraryOverviewDto): { dateFrom: Date; dateTo: Date } {
    const dateFrom = this.startOfDay(new Date(query.dateFrom));
    const dateTo = this.endOfDay(new Date(query.dateTo));

    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Valid dateFrom and dateTo are required');
    }

    if (dateFrom > dateTo) {
      throw new BadRequestException('dateFrom must be earlier than or equal to dateTo');
    }

    const maxRangeDays = 366;
    const diffDays = Math.ceil((dateTo.getTime() - dateFrom.getTime()) / 86_400_000);
    if (diffDays > maxRangeDays) {
      throw new BadRequestException(
        `Date range cannot exceed ${maxRangeDays} days for library reports`,
      );
    }

    return { dateFrom, dateTo };
  }

  private normalizeStatus(value: string): LibraryOverviewStatusFilter {
    const normalized = value.toLowerCase();
    if (normalized === 'returned') return LibraryOverviewStatusFilter.Returned;
    if (normalized === 'overdue') return LibraryOverviewStatusFilter.Overdue;
    return LibraryOverviewStatusFilter.Borrowed;
  }

  private getBucketKey(date: Date, grain: LibraryOverviewTimeGrain): string {
    const current = new Date(date);

    if (grain === LibraryOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === LibraryOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: LibraryOverviewTimeGrain): string {
    if (grain === LibraryOverviewTimeGrain.Month) return bucketKey;
    if (grain === LibraryOverviewTimeGrain.Week) return `Week of ${bucketKey}`;
    return bucketKey;
  }

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }

  private startOfDay(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private endOfDay(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }

  private startOfWeek(date: Date): Date {
    const current = this.startOfDay(date);
    const day = current.getUTCDay() || 7;
    current.setUTCDate(current.getUTCDate() - day + 1);
    return current;
  }
}
