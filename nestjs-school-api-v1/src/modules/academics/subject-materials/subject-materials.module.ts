import { Module } from '@nestjs/common';
import { SubjectMaterialsController } from './subject-materials.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Repository
import { SubjectMaterialRepository } from './repositories/subject-material.repository';

// Services (CQRS Pattern)
import { SubjectMaterialValidationService } from './services/subject-material-validation.service';
import { SubjectMaterialService } from './services/subject-material.service';
import { SubjectMaterialQueryService } from './services/subject-material-query.service';
import { SubjectMaterialBulkService } from './services/subject-material-bulk.service';
import { SubjectMaterialStatisticsService } from './services/subject-material-statistics.service';

/**
 * Subject Materials Module
 *
 * Enterprise-grade module for managing educational materials with:
 * - Repository Pattern for data access
 * - CQRS Pattern (separate read/write operations)
 * - Validation Service for business rules
 * - Bulk operations with error reporting
 * - Statistics and analytics with caching
 */
import { CacheModule } from '@nestjs/cache-manager';

@Module({
  imports: [PrismaModule, LoggerModule, CountersModule, CacheModule.register()],
  controllers: [SubjectMaterialsController],
  providers: [
    // Repository Layer
    SubjectMaterialRepository,

    // Validation Layer
    SubjectMaterialValidationService,

    // Service Layer (CQRS)
    SubjectMaterialService, // Commands (Write operations)
    SubjectMaterialQueryService, // Queries (Read operations with caching)
    SubjectMaterialBulkService, // Bulk operations
    SubjectMaterialStatisticsService, // Analytics & Statistics
  ],
  exports: [
    // Export services for use in other modules
    SubjectMaterialService,
    SubjectMaterialQueryService,
    SubjectMaterialRepository,
  ],
})
export class SubjectMaterialsModule {}
