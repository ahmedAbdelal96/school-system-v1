import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { GradeLevelsController } from './grade-levels.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';

// Repository
import { GradeLevelsRepository } from './repositories/grade-levels.repository';

// Services
import { GradeLevelsService } from './services/grade-levels.service';
import { GradeLevelsQueryService } from './services/grade-levels-query.service';
import { GradeLevelsValidationService } from './services/grade-levels-validation.service';
import { CountersModule } from '../../platform/counters/counters.module';

/**
 * ============================================================================
 * GRADE LEVELS MODULE
 * ============================================================================
 *
 * **Architecture**: Enterprise-Grade with CQRS Pattern
 *
 * **Structure**:
 * - Repository: Data access layer (Prisma queries)
 * - ValidationService: Business rule validation
 * - Service: Command operations (Create, Update, Delete, Reorder)
 * - QueryService: Read operations (FindAll, FindOne)
 *
 * **Features**:
 * - Code/Name uniqueness per school
 * - Display order management with auto-normalization
 * - Soft delete with restore
 * - Cascade protection (checks for active classes/students)
 * - Intelligent caching (school list, single items)
 * - Transaction support for reorder operations
 *
 * **Endpoints**:
 * - POST   /grade-levels              - Create
 * - GET    /grade-levels              - List with pagination
 * - GET    /grade-levels/:id          - Get single
 * - PATCH  /grade-levels/:id          - Update
 * - DELETE /grade-levels/:id          - Soft delete
 * - PATCH  /grade-levels/:id/restore  - Restore
 * - POST   /grade-levels/reorder      - Reorder
 *
 * ============================================================================
 */

@Module({
  imports: [
    PrismaModule,
    LoggerModule,
    CacheModule.register({
      ttl: 300, // 5 minutes default
      max: 100, // Maximum items in cache
    }),
    CountersModule,
  ],
  controllers: [GradeLevelsController],
  providers: [
    // Repository
    GradeLevelsRepository,
    // Services
    GradeLevelsValidationService,
    GradeLevelsService,
    GradeLevelsQueryService,
  ],
  exports: [GradeLevelsService, GradeLevelsQueryService, GradeLevelsRepository],
})
export class GradeLevelsModule {}
