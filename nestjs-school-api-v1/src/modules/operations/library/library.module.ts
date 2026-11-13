import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Controller
import { LibraryController } from './library.controller';

// Repositories (Data Access Layer)
import { LibraryBookRepository } from './repositories/library-book.repository';
import { BorrowRecordRepository } from './repositories/borrow-record.repository';

// Services (Business Logic Layer)
import { LibraryValidationService } from './services/library-validation.service';
import { LibraryService } from './services/library.service';
import { LibraryQueryService } from './services/library-query.service';
import { LibraryBorrowService } from './services/library-borrow.service';
import { LibraryStatisticsService } from './services/library-statistics.service';

// ================================================================
// Library Module - Enterprise Grade Architecture
// ================================================================
// Pattern: Repository + CQRS + Validation Layer
//
// Repositories:
//   - LibraryBookRepository    → Book data access (CRUD)
//   - BorrowRecordRepository   → Borrow record data access + aggregations
//
// Services:
//   - LibraryValidationService → Business rules (ISBN unique, borrow limits, etc.)
//   - LibraryService           → Book CRUD (write operations)
//   - LibraryQueryService      → Read operations with caching
//   - LibraryBorrowService     → Borrow/Return/Renew lifecycle
//   - LibraryStatisticsService → Analytics and statistics
//
// Cache Strategy:
//   - Book single: 2 min TTL
//   - Book list: 30 sec TTL (changes with borrow/return)
//   - Borrow records: 20 sec TTL
//   - Statistics: 5-10 min TTL (heavy queries)
// ================================================================

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    CacheModule.register({
      ttl: 30000, // 30 seconds default
      max: 200, // Max cached items
    }),
    CountersModule,
  ],

  controllers: [LibraryController],

  providers: [
    // Repository Layer
    LibraryBookRepository,
    BorrowRecordRepository,

    // Service Layer
    LibraryValidationService,
    LibraryService,
    LibraryQueryService,
    LibraryBorrowService,
    LibraryStatisticsService,
  ],

  exports: [
    LibraryService,
    LibraryQueryService,
    LibraryBorrowService,
    LibraryStatisticsService,
    LibraryBookRepository,
    BorrowRecordRepository,
  ],
})
export class LibraryModule {}
