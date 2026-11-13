import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { ClassesController } from './classes.controller';
import { ClassService } from './services/class.service';
import { ClassQueryService } from './services/class-query.service';
import { ClassBulkService } from './services/class-bulk.service';
import { ClassValidationService } from './services/class-validation.service';
import { ClassRepository } from './repositories/class.repository';
import { CountersModule } from '../../platform/counters/counters.module';

/**
 * ============================================================================
 * CLASSES MODULE
 * ============================================================================
 *
 * **Purpose**: Class management (operational grouping of students)
 *
 * **Architecture**:
 * - Repository Pattern: ClassRepository (data access layer)
 * - CQRS Pattern: Separate read/write services
 * - Service Layer: 5 focused services (CRUD, Query, Bulk, Validation, Repository)
 * - Caching: Intelligent caching for read operations
 * - Transactions: All mutations in Prisma transactions
 * - Soft Delete: Audit trail with deletedAt, deletedBy
 *
 * **Services**:
 * 1. ClassRepository - Data access layer with transaction support
 * 2. ClassValidationService - Business rules and validation logic
 * 3. ClassService - CRUD operations (Create, Update, Delete, Restore)
 * 4. ClassQueryService - Read operations with caching (Find, Search, List, Capacity)
 * 5. ClassBulkService - Bulk operations in transactions
 *
 * **Performance Features**:
 * - In-memory caching (1 hour for findOne, 30 min for lists, 15 min for search, 5 min for capacity)
 * - Cache invalidation after mutations
 * - Bulk operations 10-20x faster than individual operations
 * - Transaction support prevents partial updates
 *
 * **Security Features**:
 * - Input sanitization (XSS protection)
 * - UUID validation (SQL injection protection)
 * - DoS protection (max 100 items per page)
 * - Soft delete (data recovery + audit trail)
 *
 * **Business Rules**:
 * - Class is operational grouping (NOT academic level)
 * - One class per school per unique name
 * - Class must belong to grade level
 * - Grade level must belong to same school
 * - Cannot delete class with active students
 * - maxStudents ≥ 1
 * - minStudents ≥ 0
 * - minStudents ≤ maxStudents
 * - maxStudents cannot be reduced below current student count
 *
 * ============================================================================
 */

@Module({
  imports: [
    // Cache Module - In-memory caching for performance
    CacheModule.register({
      ttl: 3600, // Default TTL: 1 hour (in seconds)
      max: 1000, // Max 1000 items in cache
    }),
    CountersModule,
  ],

  controllers: [ClassesController],

  providers: [
    // Repository Layer (Data Access)
    ClassRepository,

    // Service Layer (Business Logic)
    ClassValidationService, // Must be first (other services depend on it)
    ClassService, // CRUD operations
    ClassQueryService, // Read operations with caching
    ClassBulkService, // Bulk operations
  ],

  exports: [
    // Export services for use by other modules
    ClassService,
    ClassQueryService,
    ClassBulkService,
    ClassRepository,
    ClassValidationService,
  ],
})
export class ClassesModule {}
