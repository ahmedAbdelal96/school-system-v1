import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { GradingScalesController } from './grading-scales.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

// Repository
import { GradingScalesRepository } from './repositories/grading-scales.repository';

// Services
import { GradingScalesService } from './services/grading-scales.service';
import { GradingScalesQueryService } from './services/grading-scales-query.service';
import { GradingScalesValidationService } from './services/grading-scales-validation.service';

/**
 * ============================================================================
 * GRADING SCALES MODULE
 * ============================================================================
 *
 * **Architecture**: Enterprise-Grade with CQRS Pattern
 *
 * **Structure**:
 * - Repository: Data access layer (Prisma queries)
 * - ValidationService: Business rule validation
 * - Service: Command operations (Create, Update, Delete)
 * - QueryService: Read operations (FindAll, FindOne, Calculate)
 *
 * **Features**:
 * - Score range validation (no overlaps)
 * - Default scale per school
 * - Grade calculation
 * - Intelligent caching
 * - Transaction support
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
  controllers: [GradingScalesController],
  providers: [
    // Repository
    GradingScalesRepository,
    // Services
    GradingScalesValidationService,
    GradingScalesService,
    GradingScalesQueryService,
  ],
  exports: [GradingScalesService, GradingScalesQueryService, GradingScalesRepository],
})
export class GradingScalesModule {}
