import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Prisma } from '@prisma/client';
import { AppLoggerService } from '../../../../logger/logger.service';
import { LibraryBookRepository } from '../repositories/library-book.repository';
import { BorrowRecordRepository } from '../repositories/borrow-record.repository';
import { QueryBooksDto, QueryBorrowRecordsDto } from '../dto';
import {
  BookEntity,
  BorrowRecordEntity,
  PaginatedBooksResponse,
  PaginatedBorrowRecordsResponse,
} from '../entities';
import { LibraryValidationService } from './library-validation.service';

/**
 * Read-only service with intelligent caching (CQRS read side).
 * All queries go through this service for cache optimization.
 */
@Injectable()
export class LibraryQueryService {
  // Cache TTL in milliseconds
  private readonly CACHE_TTL = {
    SINGLE_BOOK: 120000, // 2 minutes
    BOOK_LIST: 30000, // 30 seconds (books change with borrow/return)
    BORROW_LIST: 20000, // 20 seconds (borrowings change frequently)
    STUDENT_BORROWINGS: 30000, // 30 seconds
    OVERDUE: 60000, // 1 minute
  };

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly bookRepository: LibraryBookRepository,
    private readonly borrowRepository: BorrowRecordRepository,
    private readonly validationService: LibraryValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(LibraryQueryService.name);
  }

  // -------------------------------------------------------
  // BOOK QUERIES
  // -------------------------------------------------------

  /**
   * Find a single book by ID with optional borrowing details
   */
  async findBookById(
    bookId: string,
    schoolId: string,
    includeDetails = false,
  ): Promise<BookEntity> {
    const cacheKey = `library:book:${schoolId}:${bookId}:${includeDetails}`;
    const cached = await this.cacheManager.get<BookEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'findBookById');
      return cached;
    }

    const book = includeDetails
      ? await this.bookRepository.findByIdWithDetails(bookId, schoolId)
      : await this.bookRepository.findByIdAndSchool(bookId, schoolId);

    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const entity = this.mapBookToEntity(book);
    await this.cacheManager.set(cacheKey, entity, this.CACHE_TTL.SINGLE_BOOK);

    return entity;
  }

  /**
   * Search and filter books with pagination
   */
  async findBooks(query: QueryBooksDto, schoolId: string): Promise<PaginatedBooksResponse> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'title',
      sortOrder = 'asc',
      search,
      author,
      isbn,
      available,
      includeBorrowCount,
    } = query;

    const cacheKey = `library:books:${schoolId}:${JSON.stringify(query)}`;
    const cached = await this.cacheManager.get<PaginatedBooksResponse>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'findBooks');
      return cached;
    }

    const skip = (page - 1) * limit;

    // Build where clause
    const where: Prisma.LibraryBooksWhereInput = { schoolId };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { titleAr: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
        { authorAr: { contains: search, mode: 'insensitive' } },
        { isbn: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (author) {
      where.author = { contains: author, mode: 'insensitive' };
    }
    if (isbn) {
      where.isbn = { contains: isbn, mode: 'insensitive' };
    }
    if (available !== undefined) {
      where.available = available;
    }

    // Build order
    const orderBy: Prisma.LibraryBooksOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [books, totalItems] = await Promise.all([
      this.bookRepository.findMany(where, skip, limit, orderBy, includeBorrowCount),
      this.bookRepository.count(where),
    ]);

    const result: PaginatedBooksResponse = {
      data: books.map((b) => this.mapBookToEntity(b)),
      page,
      limit,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.BOOK_LIST);
    return result;
  }

  // -------------------------------------------------------
  // BORROW RECORD QUERIES
  // -------------------------------------------------------

  /**
   * Find borrow records with filtering and pagination
   */
  async findBorrowRecords(
    query: QueryBorrowRecordsDto,
    schoolId: string,
  ): Promise<PaginatedBorrowRecordsResponse> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'borrowDate',
      sortOrder = 'desc',
      search,
      studentId,
      bookId,
      status,
    } = query;

    const cacheKey = `library:borrows:${schoolId}:${JSON.stringify(query)}`;
    const cached = await this.cacheManager.get<PaginatedBorrowRecordsResponse>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'findBorrowRecords');
      return cached;
    }

    const skip = (page - 1) * limit;

    const where: Prisma.BorrowRecordsWhereInput = { schoolId };
    if (studentId) where.studentId = studentId;
    if (bookId) where.bookId = bookId;
    if (status) where.status = status;
    if (search) {
      const phoneVariants = this.buildPhoneSearchVariants(search);
      const searchConditions: Prisma.BorrowRecordsWhereInput[] = [
        {
          students: {
            is: {
              OR: [
                { users: { fullName: { contains: search, mode: 'insensitive' } } },
                { users: { nameAr: { contains: search, mode: 'insensitive' } } },
                { users: { email: { contains: search, mode: 'insensitive' } } },
                ...phoneVariants.map((variant) => ({
                  users: { phone: { contains: variant, mode: 'insensitive' as const } },
                })),
              ],
            },
          },
        },
        {
          libraryBooks: {
            is: {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { titleAr: { contains: search, mode: 'insensitive' } },
                { author: { contains: search, mode: 'insensitive' } },
                { authorAr: { contains: search, mode: 'insensitive' } },
                { isbn: { contains: search, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
      if (this.isUuid(search)) {
        searchConditions.push({ studentId: search }, { bookId: search });
      }
      const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
      where.AND = [...existingAnd, { OR: searchConditions }];
    }

    const orderBy: Prisma.BorrowRecordsOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [records, totalItems] = await Promise.all([
      this.borrowRepository.findMany(where, skip, limit, orderBy),
      this.borrowRepository.count(where),
    ]);

    const finePerDay = this.validationService.finePerDay;
    const result: PaginatedBorrowRecordsResponse = {
      data: records.map((r) => this.mapBorrowToEntity(r, finePerDay)),
      page,
      limit,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.BORROW_LIST);
    return result;
  }

  /**
   * Get active borrowings for a specific student
   */
  async getStudentBorrowings(studentId: string, schoolId: string): Promise<BorrowRecordEntity[]> {
    const cacheKey = `library:student-borrows:${schoolId}:${studentId}`;
    const cached = await this.cacheManager.get<BorrowRecordEntity[]>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getStudentBorrowings');
      return cached;
    }

    const records = await this.borrowRepository.findStudentActiveBorrowings(studentId, schoolId);

    const finePerDay = this.validationService.finePerDay;
    const result = records.map((r) => this.mapBorrowToEntity(r, finePerDay));

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STUDENT_BORROWINGS);
    return result;
  }

  /**
   * Get overdue books - checks expectedReturnDate instead of relying on status field
   */
  async getOverdueBooks(schoolId: string): Promise<BorrowRecordEntity[]> {
    const cacheKey = `library:overdue:${schoolId}`;
    const cached = await this.cacheManager.get<BorrowRecordEntity[]>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getOverdueBooks');
      return cached;
    }

    const records = await this.borrowRepository.findOverdueRecords(schoolId);

    const finePerDay = this.validationService.finePerDay;
    const result = records.map((r) => this.mapBorrowToEntity(r, finePerDay));

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.OVERDUE);
    return result;
  }

  // -------------------------------------------------------
  // ENTITY MAPPING
  // -------------------------------------------------------

  private buildPhoneSearchVariants(raw: string): string[] {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return [raw];
    const variants = new Set<string>([raw, digits]);
    if (digits.startsWith('20')) variants.add(`0${digits.slice(2)}`);
    if (digits.startsWith('0')) variants.add(`20${digits.slice(1)}`);
    if (digits.startsWith('20')) variants.add(`+${digits}`);
    if (digits.startsWith('0')) variants.add(`+20${digits.slice(1)}`);
    return [...variants];
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.trim(),
    );
  }

  private mapBookToEntity(book: any): BookEntity {
    return {
      id: book.id,
      schoolId: book.schoolId,
      title: book.title,
      titleAr: book.titleAr,
      author: book.author,
      authorAr: book.authorAr,
      isbn: book.isbn,
      available: book.available,
      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
      borrowRecords: book.borrowRecords?.map((r: any) =>
        this.mapBorrowToEntity(r, this.validationService.finePerDay),
      ),
      borrowCount: book._count?.borrowRecords || book.borrowRecords?.length || 0,
      currentStatus: book.available ? 'available' : 'borrowed',
    };
  }

  private mapBorrowToEntity(record: any, finePerDay: number): BorrowRecordEntity {
    const now = new Date();
    const expectedReturn = record.expectedReturnDate ? new Date(record.expectedReturnDate) : null;

    // Calculate overdue days only for active borrowings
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
      fineAmount: daysOverdue * finePerDay,
    };
  }
}
