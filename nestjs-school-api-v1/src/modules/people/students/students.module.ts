import { Module, forwardRef } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { StudentsController } from './students.controller';
import { StudentService } from './services/student.service';
import { StudentQueryService } from './services/student-query.service';
import { StudentBulkService } from './services/student-bulk.service';
import { StudentStatisticsService } from './services/student-statistics.service';
import { StudentIntelligenceService } from './services/student-intelligence.service';
import { StudentProfile360Service } from './services/student-profile360.service';
import { StudentValidationService } from './services/student-validation.service';
import { StudentRepository } from './repositories/student.repository';
import { UploadsModule } from '../../operations/uploads/uploads.module';
import { WalletModule } from '../../operations/wallet/wallet.module';
import { UsersModule } from '../../platform/users/users.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { FeesFinanceModule } from '../../operations/fees-finance/fees-finance.module';
import { ClassesModule } from '../../academics/classes/classes.module';
import { AuditLogsModule } from '../../platform/audit-logs/audit-logs.module';
import { StudentPlacementController } from './placement/student-placement.controller';
import { StudentPlacementService } from './placement/student-placement.service';
import { StudentCurrentPlacementService } from './services/student-current-placement.service';
import { AcademicYearsModule } from '../../academics/academic-years/academic-years.module';

/**
 * ============================================================================
 * STUDENTS MODULE
 * ============================================================================
 *
 * **Purpose**: Student enrollment and management
 *
 * **Architecture**:
 * - Repository Pattern: StudentRepository (data access layer)
 * - CQRS Pattern: Separate read/write services
 * - Service Layer: 5 focused services (CRUD, Query, Bulk, Statistics, Validation)
 * - Caching: Intelligent caching for read operations
 * - Transactions: All mutations in Prisma transactions
 * - Soft Delete: Audit trail with deletedAt, deletedBy
 *
 * **Services**:
 * 1. StudentRepository - Data access layer with transaction support
 * 2. StudentValidationService - Business rules and validation logic
 * 3. StudentService - CRUD operations (Create, Update, Delete, Restore)
 * 4. StudentQueryService - Read operations with caching (Find, Search, List)
 * 5. StudentBulkService - Bulk operations in transactions
 * 6. StudentStatisticsService - Analytics with heavy caching
 *
 * **Performance Features**:
 * - In-memory caching (1 hour for findOne, 30 min for lists, 15 min for search)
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
 * ============================================================================
 */

@Module({
  imports: [
    // Cache Module - In-memory caching for performance
    CacheModule.register({
      ttl: 3600, // Default TTL: 1 hour (in seconds)
      max: 1000, // Max 1000 items in cache
    }),

    // External module dependencies
    UploadsModule,
    WalletModule,
    CountersModule,
    forwardRef(() => FeesFinanceModule),
    ClassesModule,
    AuditLogsModule,
    AcademicYearsModule,

    // Users Module - For creating user accounts with students
    forwardRef(() => UsersModule),
  ],

  controllers: [StudentsController, StudentPlacementController],

  providers: [
    // Repository Layer (Data Access)
    StudentRepository,

    // Service Layer (Business Logic)
    StudentValidationService, // Must be first (other services depend on it)
    StudentService, // CRUD operations
    {
      provide: 'StudentQueryService',
      useClass: StudentQueryService, // Read operations
    },
    StudentQueryService, // Also provide normally for controller injection
    StudentBulkService, // Bulk operations
    StudentStatisticsService, // Analytics
    StudentIntelligenceService, // Student 360 Intelligence
    StudentProfile360Service, // Student file from day one + full timeline
    StudentPlacementService,
    StudentCurrentPlacementService,
  ],

  exports: [
    StudentService,
    StudentQueryService,
    StudentBulkService,
    StudentStatisticsService,
    StudentIntelligenceService,
    StudentProfile360Service,
    StudentRepository,
    StudentValidationService,
    StudentPlacementService,
    StudentCurrentPlacementService,
  ],
})
export class StudentsModule {}
