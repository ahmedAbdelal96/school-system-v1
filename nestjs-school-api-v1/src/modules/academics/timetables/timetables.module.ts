import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { TimetablesController } from './timetables.controller';
import { TimetableRepository } from './repositories/timetable.repository';
import { TimetableSubstitutionRepository } from './repositories/timetable-substitution.repository';
import { TimetableValidationService } from './services/timetable-validation.service';
import { TimetableConflictService } from './services/timetable-conflict.service';
import { TimetableService } from './services/timetable.service';
import { TimetableQueryService } from './services/timetable-query.service';
import { TimetableStatisticsService } from './services/timetable-statistics.service';
import { TimetableSubstitutionService } from './services/timetable-substitution.service';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { AcademicYearsModule } from '../academic-years/academic-years.module';

/**
 * ============================================================================
 * TIMETABLES MODULE
 * ============================================================================
 *
 * **Purpose**: School timetable / schedule management
 *
 * **Architecture**:
 * - Repository Pattern: TimetableRepository (data access layer)
 * - CQRS Pattern: Separate read/write services
 * - Service Layer: 5 focused services (CRUD, Query, Conflict, Statistics, Validation)
 * - Caching: Intelligent caching for weekly views and statistics
 * - Transactions: All mutations in Prisma transactions
 * - Hard Delete: No soft delete (per schema)
 *
 * **Services**:
 * 1. TimetableRepository - Data access with transaction support
 * 2. TimetableValidationService - Business rules (time, entities, conflicts)
 * 3. TimetableConflictService - 3D conflict detection (class, teacher, room)
 * 4. TimetableService - CRUD, bulk, substitution, clone operations
 * 5. TimetableQueryService - Read operations with caching
 * 6. TimetableStatisticsService - Analytics (workload, utilization)
 *
 * ============================================================================
 */
@Module({
  imports: [
    PrismaModule,
    CountersModule,
    AcademicYearsModule,
    CacheModule.register({
      ttl: 300, // Default TTL: 5 minutes (in seconds)
      max: 500, // Max 500 items in cache
    }),
  ],

  controllers: [TimetablesController],

  providers: [
    // Repository Layer
    TimetableRepository,
    TimetableSubstitutionRepository,

    // Validation Layer (other services depend on it)
    TimetableValidationService,

    // Service Layer
    TimetableConflictService,
    TimetableService,
    TimetableQueryService,
    TimetableStatisticsService,
    TimetableSubstitutionService,
  ],

  exports: [
    TimetableService,
    TimetableQueryService,
    TimetableStatisticsService,
    TimetableSubstitutionService,
    TimetableRepository,
  ],
})
export class TimetablesModule {}
