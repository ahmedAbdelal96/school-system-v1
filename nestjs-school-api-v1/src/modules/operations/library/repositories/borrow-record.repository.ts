import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { Prisma, BorrowRecords } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';
import { PrismaTransaction } from './library-book.repository';

@Injectable()
export class BorrowRecordRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(BorrowRecordRepository.name);
  }

  // -------------------------------------------------------
  // Default includes for borrow record queries
  // -------------------------------------------------------
  private defaultIncludes(): Prisma.BorrowRecordsInclude {
    return {
      libraryBooks: {
        select: {
          id: true,
          title: true,
          titleAr: true,
          author: true,
          authorAr: true,
          isbn: true,
        },
      },
      students: {
        include: {
          users: {
            select: { fullName: true, nameAr: true, avatar: true },
          },
          gradeLevels: { select: { name: true, nameAr: true } },
          classes: { select: { name: true, nameAr: true } },
        },
      },
    };
  }

  // -------------------------------------------------------
  // CREATE
  // -------------------------------------------------------
  async create(
    data: Prisma.BorrowRecordsCreateInput,
    tx?: PrismaTransaction,
  ): Promise<BorrowRecords> {
    const client = tx || this.prisma;
    return client.borrowRecords.create({
      data,
      include: this.defaultIncludes(),
    });
  }

  // -------------------------------------------------------
  // READ - Single
  // -------------------------------------------------------
  async findById(id: string): Promise<BorrowRecords | null> {
    return this.prisma.borrowRecords.findUnique({
      where: { id },
      include: this.defaultIncludes(),
    });
  }

  async findByIdAndSchool(id: string, schoolId: string): Promise<BorrowRecords | null> {
    return this.prisma.borrowRecords.findFirst({
      where: { id, schoolId },
      include: this.defaultIncludes(),
    });
  }

  /**
   * Check if student already has an active borrowing for this book
   */
  async findActiveBorrowing(bookId: string, studentId: string): Promise<BorrowRecords | null> {
    return this.prisma.borrowRecords.findFirst({
      where: {
        bookId,
        studentId,
        status: { in: ['borrowed', 'overdue'] },
      },
    });
  }

  // -------------------------------------------------------
  // READ - Multiple
  // -------------------------------------------------------
  async findMany(
    where: Prisma.BorrowRecordsWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.BorrowRecordsOrderByWithRelationInput,
  ): Promise<BorrowRecords[]> {
    return this.prisma.borrowRecords.findMany({
      where,
      skip,
      take,
      orderBy,
      include: this.defaultIncludes(),
    });
  }

  async count(where: Prisma.BorrowRecordsWhereInput): Promise<number> {
    return this.prisma.borrowRecords.count({ where });
  }

  /**
   * Get active borrowings for a student (borrowed or overdue)
   */
  async findStudentActiveBorrowings(studentId: string, schoolId: string): Promise<BorrowRecords[]> {
    return this.prisma.borrowRecords.findMany({
      where: {
        studentId,
        schoolId,
        status: { in: ['borrowed', 'overdue'] },
      },
      include: this.defaultIncludes(),
      orderBy: { borrowDate: 'desc' },
    });
  }

  /**
   * Find overdue records: borrowed status + expectedReturnDate passed
   */
  async findOverdueRecords(schoolId: string): Promise<BorrowRecords[]> {
    return this.prisma.borrowRecords.findMany({
      where: {
        schoolId,
        status: 'borrowed',
        expectedReturnDate: { lt: new Date() },
      },
      include: this.defaultIncludes(),
      orderBy: { expectedReturnDate: 'asc' },
    });
  }

  // -------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------
  async update(
    id: string,
    data: Prisma.BorrowRecordsUpdateInput,
    tx?: PrismaTransaction,
  ): Promise<BorrowRecords> {
    const client = tx || this.prisma;
    return client.borrowRecords.update({
      where: { id },
      data,
      include: this.defaultIncludes(),
    });
  }

  /**
   * Bulk update overdue records: mark as 'overdue' where expectedReturnDate has passed
   */
  async markOverdueRecords(schoolId: string, tx?: PrismaTransaction): Promise<{ count: number }> {
    const client = tx || this.prisma;
    return client.borrowRecords.updateMany({
      where: {
        schoolId,
        status: 'borrowed',
        expectedReturnDate: { lt: new Date() },
      },
      data: { status: 'overdue' },
    });
  }

  // -------------------------------------------------------
  // DELETE
  // -------------------------------------------------------
  async delete(id: string, tx?: PrismaTransaction): Promise<BorrowRecords> {
    const client = tx || this.prisma;
    return client.borrowRecords.delete({ where: { id } });
  }

  // -------------------------------------------------------
  // AGGREGATIONS
  // -------------------------------------------------------

  /**
   * Count active borrowings for a student in a school
   */
  async countStudentActiveBorrowings(studentId: string, schoolId: string): Promise<number> {
    return this.prisma.borrowRecords.count({
      where: {
        studentId,
        schoolId,
        status: { in: ['borrowed', 'overdue'] },
      },
    });
  }

  /**
   * Count active borrowings for a specific book
   */
  async countBookActiveBorrowings(bookId: string): Promise<number> {
    return this.prisma.borrowRecords.count({
      where: {
        bookId,
        status: { in: ['borrowed', 'overdue'] },
      },
    });
  }

  /**
   * Library statistics aggregation (parallel queries for performance)
   */
  async getLibraryStats(schoolId: string): Promise<{
    totalBooks: number;
    availableBooks: number;
    borrowedBooks: number;
    overdueRecords: number;
    activeBorrowings: number;
    totalBorrowsAllTime: number;
  }> {
    const [
      totalBooks,
      availableBooks,
      borrowedBooks,
      overdueRecords,
      activeBorrowings,
      totalBorrowsAllTime,
    ] = await Promise.all([
      this.prisma.libraryBooks.count({ where: { schoolId } }),
      this.prisma.libraryBooks.count({ where: { schoolId, available: true } }),
      this.prisma.libraryBooks.count({ where: { schoolId, available: false } }),
      this.prisma.borrowRecords.count({
        where: { schoolId, status: 'overdue' },
      }),
      this.prisma.borrowRecords.count({
        where: { schoolId, status: { in: ['borrowed', 'overdue'] } },
      }),
      this.prisma.borrowRecords.count({ where: { schoolId } }),
    ]);

    return {
      totalBooks,
      availableBooks,
      borrowedBooks,
      overdueRecords,
      activeBorrowings,
      totalBorrowsAllTime,
    };
  }

  /**
   * Get top borrowed books
   */
  async getTopBorrowedBooks(
    schoolId: string,
    limit = 10,
  ): Promise<{ bookId: string; _count: number }[]> {
    const result = await this.prisma.borrowRecords.groupBy({
      by: ['bookId'],
      where: { schoolId, bookId: { not: null } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: limit,
    });

    return result.map((r) => ({
      bookId: r.bookId!,
      _count: r._count.id,
    }));
  }

  /**
   * Get borrowing stats by month
   */
  async getMonthlyBorrowCount(
    schoolId: string,
    year: number,
  ): Promise<{ month: number; count: number }[]> {
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year + 1, 0, 1);

    const records = await this.prisma.borrowRecords.findMany({
      where: {
        schoolId,
        borrowDate: { gte: startDate, lt: endDate },
      },
      select: { borrowDate: true },
    });

    // Group by month
    const monthlyMap = new Map<number, number>();
    for (const record of records) {
      if (record.borrowDate) {
        const month = record.borrowDate.getMonth() + 1;
        monthlyMap.set(month, (monthlyMap.get(month) || 0) + 1);
      }
    }

    return Array.from(monthlyMap.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month - b.month);
  }
}
