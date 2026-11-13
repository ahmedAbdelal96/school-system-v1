import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { LibraryBookRepository } from '../repositories/library-book.repository';
import { BorrowRecordRepository } from '../repositories/borrow-record.repository';
import { LibraryValidationService } from './library-validation.service';
import { BorrowBookDto, ReturnBookDto, RenewBookDto } from '../dto';
import { BorrowRecordEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Handles all borrowing lifecycle operations: borrow, return, renew.
 * All mutations are wrapped in transactions for data consistency.
 */
@Injectable()
export class LibraryBorrowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookRepository: LibraryBookRepository,
    private readonly borrowRepository: BorrowRecordRepository,
    private readonly validationService: LibraryValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(LibraryBorrowService.name);
  }

  // -------------------------------------------------------
  // BORROW
  // -------------------------------------------------------
  async borrowBook(dto: BorrowBookDto, schoolId: string): Promise<BorrowRecordEntity> {
    this.logger.log(`Borrowing book ${dto.bookId} for student ${dto.studentId}`, 'borrowBook');

    // Full composite validation (book available + student valid + no dups + limit check)
    await this.validationService.validateCreateBorrowing(dto.bookId, dto.studentId!, schoolId);

    const borrowDate = dto.borrowDate ? new Date(dto.borrowDate) : new Date();
    const expectedReturnDate = dto.expectedReturnDate
      ? new Date(dto.expectedReturnDate)
      : new Date(
          borrowDate.getTime() + this.validationService.defaultBorrowDays * 24 * 60 * 60 * 1000,
        );

    // Atomic transaction: create record + update book availability
    const record = await this.prisma.$transaction(async (tx) => {
      // Step 1: Create borrow record with expectedReturnDate persisted
      const borrowRecord = await this.borrowRepository.create(
        {
          students: { connect: { id: dto.studentId! } },
          schools: { connect: { id: schoolId } },
          libraryBooks: { connect: { id: dto.bookId } },
          borrowDate,
          expectedReturnDate,
          returnDate: null,
          renewCount: 0,
          status: 'borrowed',
        },
        tx,
      );

      // Step 2: Mark book as unavailable (in same transaction)
      await this.bookRepository.update(dto.bookId, { available: false }, tx);
      await this.countersService.transitionStatus(
        schoolId,
        'library-books',
        'available',
        'unavailable',
        'list',
        tx as any,
      );

      return borrowRecord;
    });

    this.logger.log(`Book borrowed: record ${record.id}`, 'borrowBook');
    return this.mapToEntity(record);
  }

  // -------------------------------------------------------
  // RETURN
  // -------------------------------------------------------
  async returnBook(
    recordId: string,
    dto: ReturnBookDto,
    schoolId: string,
  ): Promise<BorrowRecordEntity> {
    this.logger.log(`Returning book: record ${recordId}`, 'returnBook');

    // Validate record exists and is returnable
    const existingRecord = await this.validationService.validateCanReturn(recordId, schoolId);

    const returnDate = dto.returnDate ? new Date(dto.returnDate) : new Date();

    // Atomic transaction: update record + make book available again
    const record = await this.prisma.$transaction(async (tx) => {
      // Step 1: Update borrow record
      const updatedRecord = await this.borrowRepository.update(
        recordId,
        {
          returnDate,
          status: 'returned',
        },
        tx,
      );

      // Step 2: Mark book as available again
      if (existingRecord.bookId) {
        await this.bookRepository.update(existingRecord.bookId, { available: true }, tx);
        await this.countersService.transitionStatus(
          schoolId,
          'library-books',
          'unavailable',
          'available',
          'list',
          tx as any,
        );
      }

      return updatedRecord;
    });

    this.logger.log(`Book returned: record ${recordId}`, 'returnBook');
    return this.mapToEntity(record);
  }

  // -------------------------------------------------------
  // RENEW
  // -------------------------------------------------------
  async renewBook(
    recordId: string,
    dto: RenewBookDto,
    schoolId: string,
  ): Promise<BorrowRecordEntity> {
    this.logger.log(`Renewing book: record ${recordId}`, 'renewBook');

    const additionalDays = dto.additionalDays || 7;

    // Validate record can be renewed (status + max renewals)
    this.validationService.validateRenewalDays(additionalDays);
    const existingRecord = await this.validationService.validateCanRenew(recordId, schoolId);

    // Calculate new expected return date from current expectedReturnDate
    const currentExpectedReturn = existingRecord.expectedReturnDate || new Date();
    const baseDate =
      new Date(currentExpectedReturn) < new Date()
        ? new Date() // If already overdue, extend from today
        : new Date(currentExpectedReturn);

    const newExpectedReturnDate = new Date(
      baseDate.getTime() + additionalDays * 24 * 60 * 60 * 1000,
    );

    const record = await this.prisma.$transaction(async (tx) => {
      return this.borrowRepository.update(
        recordId,
        {
          expectedReturnDate: newExpectedReturnDate,
          renewCount: { increment: 1 },
          // If overdue, change back to borrowed since we extended
          status: 'borrowed',
        },
        tx,
      );
    });

    this.logger.log(
      `Book renewed: record ${recordId}, new return date: ${newExpectedReturnDate.toISOString()}`,
      'renewBook',
    );
    return this.mapToEntity(record);
  }

  // -------------------------------------------------------
  // OVERDUE SYNC
  // Marks records as 'overdue' where expectedReturnDate has passed.
  // Can be called by a cron job or manually by admin.
  // -------------------------------------------------------
  async syncOverdueRecords(schoolId: string): Promise<{ updated: number }> {
    this.logger.log('Syncing overdue records', 'syncOverdueRecords');

    const result = await this.prisma.$transaction(async (tx) => {
      return this.borrowRepository.markOverdueRecords(schoolId, tx);
    });

    this.logger.log(`Overdue sync complete: ${result.count} records updated`, 'syncOverdueRecords');
    return { updated: result.count };
  }

  // -------------------------------------------------------
  // ENTITY MAPPING
  // -------------------------------------------------------
  private mapToEntity(record: any): BorrowRecordEntity {
    const now = new Date();
    const expectedReturn = record.expectedReturnDate ? new Date(record.expectedReturnDate) : null;

    const isActive = record.status === 'borrowed' || record.status === 'overdue';
    const daysOverdue =
      isActive && expectedReturn && now > expectedReturn
        ? Math.floor((now.getTime() - expectedReturn.getTime()) / (1000 * 60 * 60 * 24))
        : 0;

    return {
      id: record.id,
      studentId: record.studentId,
      schoolId: record.schoolId,
      bookId: record.bookId,
      borrowDate: record.borrowDate,
      expectedReturnDate: record.expectedReturnDate,
      returnDate: record.returnDate,
      renewCount: record.renewCount || 0,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      book: record.libraryBooks
        ? {
            id: record.libraryBooks.id,
            title: record.libraryBooks.title,
            titleAr: record.libraryBooks.titleAr,
            author: record.libraryBooks.author,
            authorAr: record.libraryBooks.authorAr,
            isbn: record.libraryBooks.isbn,
          }
        : undefined,
      student: record.students
        ? {
            id: record.students.id,
            fullName: record.students.users?.fullName,
            nameAr: record.students.users?.nameAr,
            avatar: record.students.users?.avatar,
            gradeLevel: record.students.gradeLevels
              ? {
                  name: record.students.gradeLevels.name,
                  nameAr: record.students.gradeLevels.nameAr,
                }
              : undefined,
            class: record.students.classes
              ? {
                  name: record.students.classes.name,
                  nameAr: record.students.classes.nameAr,
                }
              : undefined,
          }
        : undefined,
      daysOverdue,
      fineAmount: daysOverdue * this.validationService.finePerDay,
    };
  }
}
