import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { AcademicYearsController } from './academic-years.controller';
import { AcademicYearRepository } from './repositories/academic-year.repository';
import { AcademicYearService } from './services/academic-year.service';
import { AcademicYearQueryService } from './services/academic-year-query.service';
import { AcademicYearValidationService } from './services/academic-year-validation.service';
import { AcademicYearBulkService } from './services/academic-year-bulk.service';
import { AcademicContextService } from './services/academic-context.service';
import { YearCloseService } from './services/year-close.service';
import { CountersModule } from '../../platform/counters/counters.module';

/**
 * Academic Years Module (Enhanced - Clean Architecture + Performance)
 *
 * **Architectural Changes**:
 * ✅ Repository Pattern - Data access abstraction
 * ✅ CQRS Pattern - Separated read/write operations
 * ✅ Service Splitting - Multiple focused services instead of God Service
 * ✅ Validation Service - Business rules in dedicated service
 * ✅ Swagger Decorators - Documentation extracted from controller
 * ✅ Soft Delete - Data safety with audit trail
 * ✅ Transactions - Data integrity
 * ✅ Caching - Performance optimization
 *
 * **Provider Hierarchy**:
 * ```
 * Controller (Routing only)
 *   ├── AcademicYearService (CRUD Operations - Write side)
 *   │   ├── AcademicYearRepository (Data Access)
 *   │   └── AcademicYearValidationService (Business Rules)
 *   │       └── AcademicYearRepository (Validation queries)
 *   │
 *   └── AcademicYearQueryService (Query Operations - Read side with Caching)
 *       ├── AcademicYearRepository (Data Access)
 *       ├── AcademicYearValidationService (Access validation)
 *       └── CacheManager (Performance optimization)
 * ```
 *
 * **Benefits**:
 * - Controller reduced from 255 lines to 111 lines
 * - Service split into 3 focused files (~120 lines each)
 * - Clear separation of concerns (CRUD vs Queries vs Validation)
 * - Easy to test (28 unit tests written)
 * - Reusable components across modules
 * - Swagger documentation centralized and reusable
 * - High performance via caching
 *
 * **File Structure**:
 * - services/ → 3 service files (CRUD, Query, Validation)
 * - repositories/ → Data access layer
 * - decorators/ → Swagger documentation
 * - __tests__/ → 28 unit tests
 */
@Module({
  imports: [
    // Cache Module for performance optimization
    CacheModule.register({
      ttl: 3600, // 1 hour cache TTL (in seconds)
      max: 100, // Maximum number of items in cache
    }),
    CountersModule,
  ],
  controllers: [AcademicYearsController],
  providers: [
    // Data Access Layer
    AcademicYearRepository,

    // Business Logic Layer (split by responsibility)
    AcademicYearService, // CRUD operations (create, update, delete)
    AcademicYearQueryService, // Query operations (findAll, findOne, getCurrentYear)
    AcademicYearValidationService, // Business rule validation
    AcademicYearBulkService, // Bulk operations (create multiple, delete multiple, rollover)
    AcademicContextService,
    YearCloseService,

    // For forwardRef circular dependency resolution
    {
      provide: 'AcademicYearQueryService',
      useExisting: AcademicYearQueryService,
    },
  ],
  exports: [
    AcademicYearService, // Export for other modules needing CRUD
    AcademicYearQueryService, // Export for other modules needing queries
    AcademicYearBulkService, // Export for bulk operations
    AcademicYearRepository, // Export for advanced use cases
    AcademicContextService,
  ],
})
export class AcademicYearsModule {}
