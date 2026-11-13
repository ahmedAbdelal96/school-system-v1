import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AppLoggerService } from '../../../../logger/logger.service';
import { BorrowRecordRepository } from '../repositories/borrow-record.repository';
import { LibraryBookRepository } from '../repositories/library-book.repository';
import { LibraryValidationService } from './library-validation.service';
import { LibraryStatsEntity } from '../entities';

/**
 * Library analytics and statistics service.
 * Heavy caching applied since stats don't change on every request.
 */
@Injectable()
export class LibraryStatisticsService {
  private readonly CACHE_TTL = {
    STATS: 300000, // 5 minutes
    TOP_BOOKS: 600000, // 10 minutes
    MONTHLY: 600000, // 10 minutes
  };

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly borrowRepository: BorrowRecordRepository,
    private readonly bookRepository: LibraryBookRepository,
    private readonly validationService: LibraryValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(LibraryStatisticsService.name);
  }

  // -------------------------------------------------------
  // LIBRARY STATS
  // -------------------------------------------------------

  /**
   * Comprehensive library statistics for admin dashboard
   */
  async getLibraryStats(schoolId: string): Promise<LibraryStatsEntity> {
    const cacheKey = `library:stats:${schoolId}`;
    const cached = await this.cacheManager.get<LibraryStatsEntity>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getLibraryStats');
      return cached;
    }

    const rawStats = await this.borrowRepository.getLibraryStats(schoolId);

    const result: LibraryStatsEntity = {
      totalBooks: rawStats.totalBooks,
      availableBooks: rawStats.availableBooks,
      borrowedBooks: rawStats.borrowedBooks,
      overdueBooks: rawStats.overdueRecords,
      activeBorrowings: rawStats.activeBorrowings,
      totalBorrowsAllTime: rawStats.totalBorrowsAllTime,
      borrowRate:
        rawStats.totalBooks > 0
          ? Math.round((rawStats.borrowedBooks / rawStats.totalBooks) * 100 * 10) / 10
          : 0,
      maxBorrowsPerStudent: this.validationService.maxBorrowsPerStudent,
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STATS);
    return result;
  }

  /**
   * Get top borrowed books ranking
   */
  async getTopBorrowedBooks(
    schoolId: string,
    limit = 10,
  ): Promise<{ bookId: string; borrowCount: number; title: string; author: string }[]> {
    const cacheKey = `library:top-books:${schoolId}:${limit}`;
    const cached = await this.cacheManager.get<any[]>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getTopBorrowedBooks');
      return cached;
    }

    const topBooks = await this.borrowRepository.getTopBorrowedBooks(schoolId, limit);

    // Enrich with book details
    const result = await Promise.all(
      topBooks.map(async (item) => {
        const book = await this.bookRepository.findById(item.bookId);
        return {
          bookId: item.bookId,
          borrowCount: item._count,
          title: book?.title || 'Unknown',
          author: book?.author || 'Unknown',
        };
      }),
    );

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.TOP_BOOKS);
    return result;
  }

  /**
   * Monthly borrowing trend for a given year
   */
  async getMonthlyBorrowTrend(
    schoolId: string,
    year?: number,
  ): Promise<{ month: number; count: number }[]> {
    const targetYear = year || new Date().getFullYear();
    const cacheKey = `library:monthly:${schoolId}:${targetYear}`;
    const cached = await this.cacheManager.get<any[]>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: ${cacheKey}`, 'getMonthlyBorrowTrend');
      return cached;
    }

    const result = await this.borrowRepository.getMonthlyBorrowCount(schoolId, targetYear);

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.MONTHLY);
    return result;
  }
}
