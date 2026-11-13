import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { LibraryBookRepository } from '../repositories/library-book.repository';
import { LibraryValidationService } from './library-validation.service';
import { CreateBookDto, UpdateBookDto, UpdateBookStatusDto } from '../dto';
import { BookEntity } from '../entities';
import { CountersService } from '../../../platform/counters/counters.service';

/**
 * Book CRUD operations with transaction support.
 * Write-only service (CQRS: writes go here, reads go to LibraryQueryService).
 */
@Injectable()
export class LibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookRepository: LibraryBookRepository,
    private readonly validationService: LibraryValidationService,
    private readonly logger: AppLoggerService,
    private readonly countersService: CountersService,
  ) {
    this.logger.setContext(LibraryService.name);
  }

  // -------------------------------------------------------
  // CREATE
  // -------------------------------------------------------
  async createBook(dto: CreateBookDto, schoolId: string): Promise<BookEntity> {
    this.logger.log(`Creating book: ${dto.title}`, 'createBook');

    // Validate ISBN uniqueness
    await this.validationService.validateIsbnUnique(dto.isbn, schoolId);

    const book = await this.prisma.$transaction(async (tx) => {
      const createdBook = await this.bookRepository.create(
        {
          schools: { connect: { id: schoolId } },
          title: dto.title,
          titleAr: dto.titleAr,
          author: dto.author,
          authorAr: dto.authorAr,
          isbn: dto.isbn,
          available: dto.available ?? true,
        },
        tx,
      );
      await this.countersService.incrementCounters(
        schoolId,
        'library-books',
        {
          total: 1,
          [createdBook.available ? 'available' : 'unavailable']: 1,
        },
        'list',
        tx as any,
      );

      return createdBook;
    });

    this.logger.log(`Book created: ${book.id}`, 'createBook');
    return this.mapToEntity(book);
  }

  // -------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------
  async updateBook(bookId: string, dto: UpdateBookDto, schoolId: string): Promise<BookEntity> {
    this.logger.log(`Updating book: ${bookId}`, 'updateBook');

    // Validate book exists
    await this.validationService.validateBookExists(bookId, schoolId);

    // Validate ISBN if changed
    if (dto.isbn) {
      await this.validationService.validateIsbnUnique(dto.isbn, schoolId, bookId);
    }

    const book = await this.prisma.$transaction(async (tx) => {
      return this.bookRepository.update(
        bookId,
        {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.titleAr !== undefined && { titleAr: dto.titleAr }),
          ...(dto.author !== undefined && { author: dto.author }),
          ...(dto.authorAr !== undefined && { authorAr: dto.authorAr }),
          ...(dto.isbn !== undefined && { isbn: dto.isbn }),
          ...(dto.available !== undefined && { available: dto.available }),
        },
        tx,
      );
    });

    this.logger.log(`Book updated: ${bookId}`, 'updateBook');
    return this.mapToEntity(book);
  }

  // -------------------------------------------------------
  // UPDATE STATUS
  // -------------------------------------------------------
  async updateBookStatus(
    bookId: string,
    dto: UpdateBookStatusDto,
    schoolId: string,
  ): Promise<BookEntity> {
    this.logger.log(`Updating book status: ${bookId}`, 'updateBookStatus');

    await this.validationService.validateBookExists(bookId, schoolId);

    const existingBook = await this.bookRepository.findByIdAndSchool(bookId, schoolId);
    const book = await this.bookRepository.update(bookId, {
      available: dto.available,
    });
    if (existingBook && existingBook.available !== dto.available) {
      await this.countersService.transitionStatus(
        schoolId,
        'library-books',
        existingBook.available ? 'available' : 'unavailable',
        dto.available ? 'available' : 'unavailable',
      );
    }

    this.logger.log(`Book status updated: ${bookId}`, 'updateBookStatus');
    return this.mapToEntity(book);
  }

  // -------------------------------------------------------
  // DELETE (hard delete - no soft delete fields in schema)
  // -------------------------------------------------------
  async deleteBook(bookId: string, schoolId: string): Promise<void> {
    this.logger.log(`Deleting book: ${bookId}`, 'deleteBook');

    await this.validationService.validateBookExists(bookId, schoolId);
    await this.validationService.validateCanDeleteBook(bookId);

    await this.prisma.$transaction(async (tx) => {
      const existingBook = await tx.libraryBooks.findFirst({
        where: { id: bookId, schoolId },
        select: { available: true },
      });
      await this.bookRepository.delete(bookId, tx);
      if (existingBook) {
        await this.countersService.incrementCounters(
          schoolId,
          'library-books',
          {
            total: -1,
            [existingBook.available ? 'available' : 'unavailable']: -1,
          },
          'list',
          tx as any,
        );
      }
    });

    this.logger.log(`Book deleted: ${bookId}`, 'deleteBook');
  }

  // -------------------------------------------------------
  // BULK CREATE
  // -------------------------------------------------------
  async bulkCreateBooks(
    books: CreateBookDto[],
    schoolId: string,
  ): Promise<{ created: number; skipped: number }> {
    this.logger.log(`Bulk creating ${books.length} books`, 'bulkCreateBooks');

    this.validationService.validateBulkLimit(books.length);

    const result = await this.prisma.$transaction(async (tx) => {
      // Validate all ISBNs for duplicates within the batch
      const isbnSet = new Set<string>();
      for (const book of books) {
        if (isbnSet.has(book.isbn)) {
          continue; // Skip duplicates within the batch
        }
        isbnSet.add(book.isbn);
      }

      const uniqueBooks = books.filter((b) => isbnSet.has(b.isbn));
      const data = uniqueBooks.map((dto) => ({
        schoolId,
        title: dto.title,
        titleAr: dto.titleAr || '',
        author: dto.author || null,
        authorAr: dto.authorAr || '',
        isbn: dto.isbn,
        available: dto.available ?? true,
      }));

      const { count } = await this.bookRepository.createMany(data, tx);
      if (count > 0) {
        await this.countersService.incrementCounters(
          schoolId,
          'library-books',
          {
            total: count,
          },
          'list',
          tx as any,
        );
      }
      return { created: count, skipped: books.length - count };
    });

    this.logger.log(
      `Bulk create done: ${result.created} created, ${result.skipped} skipped`,
      'bulkCreateBooks',
    );

    return result;
  }

  // -------------------------------------------------------
  // ENTITY MAPPING
  // -------------------------------------------------------
  private mapToEntity(book: any): BookEntity {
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
      borrowRecords: book.borrowRecords?.map((r: any) => this.mapBorrowRecordSummary(r)),
      borrowCount: book._count?.borrowRecords || book.borrowRecords?.length || 0,
      currentStatus: book.available ? 'available' : 'borrowed',
    };
  }

  private mapBorrowRecordSummary(record: any) {
    return {
      id: record.id,
      studentId: record.studentId,
      borrowDate: record.borrowDate,
      returnDate: record.returnDate,
      status: record.status,
    };
  }
}
