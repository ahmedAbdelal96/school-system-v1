import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { LibraryBookRepository } from '../repositories/library-book.repository';
import { BorrowRecordRepository } from '../repositories/borrow-record.repository';

/**
 * Centralized business rule validation for the Library module.
 * Every validation throws a specific NestJS exception on failure.
 */
@Injectable()
export class LibraryValidationService {
  // Max books a student can borrow at the same time
  private readonly MAX_BORROWS_PER_STUDENT = 5;
  // Default borrowing period in days
  private readonly DEFAULT_BORROW_DAYS = 14;
  // Max renewal days allowed
  private readonly MAX_RENEW_DAYS = 30;
  // Max number of renewals per borrow record
  private readonly MAX_RENEWALS = 3;
  // Fine per day overdue (in local currency)
  private readonly FINE_PER_DAY = 1;

  constructor(
    private readonly prisma: PrismaService,
    private readonly bookRepository: LibraryBookRepository,
    private readonly borrowRepository: BorrowRecordRepository,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(LibraryValidationService.name);
  }

  // -------------------------------------------------------
  // BOOK VALIDATIONS
  // -------------------------------------------------------

  /**
   * Validate that a book exists and belongs to the school
   */
  async validateBookExists(bookId: string, schoolId: string) {
    this.logger.debug(`Validating book exists: ${bookId}`);
    const book = await this.bookRepository.findByIdAndSchool(bookId, schoolId);
    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }
    return book;
  }

  /**
   * Validate that ISBN is not already used in the same school
   */
  async validateIsbnUnique(isbn: string, schoolId: string, excludeBookId?: string): Promise<void> {
    this.logger.debug(`Validating ISBN uniqueness: ${isbn}`);
    const existing = await this.bookRepository.findByIsbn(isbn, schoolId);
    if (existing && existing.id !== excludeBookId) {
      throw new BadRequestException(`Book with ISBN "${isbn}" already exists in this school`);
    }
  }

  /**
   * Validate that a book can be deleted (no active borrowings)
   */
  async validateCanDeleteBook(bookId: string): Promise<void> {
    this.logger.debug(`Validating book can be deleted: ${bookId}`);
    const activeBorrowings = await this.borrowRepository.countBookActiveBorrowings(bookId);
    if (activeBorrowings > 0) {
      throw new BadRequestException(
        `Cannot delete book that has ${activeBorrowings} active borrowing(s). Return all books first.`,
      );
    }
  }

  /**
   * Validate book availability for borrowing
   */
  async validateBookAvailable(bookId: string, schoolId: string) {
    const book = await this.validateBookExists(bookId, schoolId);
    if (!book.available) {
      throw new BadRequestException('Book is not available for borrowing');
    }
    return book;
  }

  // -------------------------------------------------------
  // STUDENT VALIDATIONS
  // -------------------------------------------------------

  /**
   * Validate that a student exists and belongs to the school
   */
  async validateStudent(studentId: string, schoolId: string) {
    this.logger.debug(`Validating student: ${studentId}`);
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, schoolId },
      include: {
        users: { select: { fullName: true, nameAr: true } },
      },
    });

    if (!student) {
      throw new BadRequestException(`Student with ID ${studentId} not found in this school`);
    }

    // Check if student is soft-deleted
    if ((student as any).isDeleted) {
      throw new BadRequestException('Cannot perform library operations for a deleted student');
    }

    return student;
  }

  /**
   * Validate that student hasn't reached the maximum borrowing limit
   */
  async validateBorrowLimit(studentId: string, schoolId: string): Promise<void> {
    this.logger.debug(`Validating borrow limit for student: ${studentId}`);
    const activeCount = await this.borrowRepository.countStudentActiveBorrowings(
      studentId,
      schoolId,
    );

    if (activeCount >= this.MAX_BORROWS_PER_STUDENT) {
      throw new BadRequestException(
        `Student has reached the maximum borrowing limit (${this.MAX_BORROWS_PER_STUDENT} books). Return some books first.`,
      );
    }
  }

  /**
   * Validate that student doesn't already have this book borrowed
   */
  async validateNoDuplicateBorrowing(bookId: string, studentId: string): Promise<void> {
    this.logger.debug(`Validating no duplicate borrowing: book=${bookId}, student=${studentId}`);
    const existing = await this.borrowRepository.findActiveBorrowing(bookId, studentId);
    if (existing) {
      throw new BadRequestException('Student already has this book borrowed');
    }
  }

  // -------------------------------------------------------
  // BORROW RECORD VALIDATIONS
  // -------------------------------------------------------

  /**
   * Validate that a borrow record exists and belongs to the school
   */
  async validateBorrowRecordExists(recordId: string, schoolId: string) {
    this.logger.debug(`Validating borrow record exists: ${recordId}`);
    const record = await this.borrowRepository.findByIdAndSchool(recordId, schoolId);
    if (!record) {
      throw new NotFoundException(`Borrow record with ID ${recordId} not found`);
    }
    return record;
  }

  /**
   * Validate that a borrow record can be returned
   */
  async validateCanReturn(recordId: string, schoolId: string) {
    const record = await this.validateBorrowRecordExists(recordId, schoolId);
    if (record.status === 'returned') {
      throw new BadRequestException('Book has already been returned');
    }
    return record;
  }

  /**
   * Validate that a borrow record can be renewed
   */
  async validateCanRenew(recordId: string, schoolId: string) {
    const record = await this.validateBorrowRecordExists(recordId, schoolId);

    if (record.status !== 'borrowed' && record.status !== 'overdue') {
      throw new BadRequestException('Only active borrowings (borrowed/overdue) can be renewed');
    }

    if ((record.renewCount || 0) >= this.MAX_RENEWALS) {
      throw new BadRequestException(
        `Maximum renewals reached (${this.MAX_RENEWALS}). Please return the book.`,
      );
    }

    return record;
  }

  /**
   * Validate renewal days
   */
  validateRenewalDays(days: number): void {
    if (days < 1 || days > this.MAX_RENEW_DAYS) {
      throw new BadRequestException(`Renewal days must be between 1 and ${this.MAX_RENEW_DAYS}`);
    }
  }

  // -------------------------------------------------------
  // COMPOSITE VALIDATIONS
  // -------------------------------------------------------

  /**
   * Full validation for creating a new borrowing
   */
  async validateCreateBorrowing(bookId: string, studentId: string, schoolId: string) {
    this.logger.debug(`Validating create borrowing: book=${bookId}, student=${studentId}`);

    // Run independent validations in parallel
    const [book, student] = await Promise.all([
      this.validateBookAvailable(bookId, schoolId),
      this.validateStudent(studentId, schoolId),
    ]);

    // Sequential validations that depend on the above
    await Promise.all([
      this.validateNoDuplicateBorrowing(bookId, studentId),
      this.validateBorrowLimit(studentId, schoolId),
    ]);

    return { book, student };
  }

  /**
   * Validate bulk operation size limit
   */
  validateBulkLimit(count: number, maxLimit = 100): void {
    if (count < 1) {
      throw new BadRequestException('At least one item is required');
    }
    if (count > maxLimit) {
      throw new BadRequestException(
        `Bulk operation limit exceeded. Maximum: ${maxLimit}, provided: ${count}`,
      );
    }
  }

  // -------------------------------------------------------
  // UTILITY GETTERS (for services to access config)
  // -------------------------------------------------------

  get defaultBorrowDays(): number {
    return this.DEFAULT_BORROW_DAYS;
  }

  get finePerDay(): number {
    return this.FINE_PER_DAY;
  }

  get maxBorrowsPerStudent(): number {
    return this.MAX_BORROWS_PER_STUDENT;
  }
}
