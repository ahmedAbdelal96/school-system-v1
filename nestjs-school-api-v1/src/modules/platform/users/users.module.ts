import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { UsersController } from './users.controller';

// Services
import { UserService } from './services/user.service';
import { UserQueryService } from './services/user-query.service';
import { UserValidationService } from './services/user-validation.service';
import { UserManagementAuthorizationService } from './services/user-management-authorization.service';

// Repository
import { UserRepository } from './repositories/user.repository';

// External modules
import { UploadsModule } from '../../operations/uploads/uploads.module';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../counters/counters.module';

/**
 * ============================================================================
 * USERS MODULE - Enterprise Grade Architecture
 * ============================================================================
 *
 * **Purpose**: User account management (authentication identity only)
 *
 * **Architecture**:
 * - Repository Pattern: UserRepository (data access abstraction)
 * - CQRS Pattern: Separate UserService (commands) and UserQueryService (queries)
 * - Validation Service: Business rules centralized
 * - Caching: Intelligent caching with TTL strategies
 *
 * **Important Note**:
 * This module handles USER ACCOUNTS only (system identity for authentication).
 * To create Student/Teacher/Parent PROFILES, use their respective modules:
 * - POST /student-admissions - Create student admission and optional enrollment
 * - POST /teachers/with-user - Create teacher with new user account
 * - POST /parents/with-user - Create parent with new user account
 *
 * **Exports**:
 * - UserService: For user CRUD operations
 * - UserQueryService: For user queries and auth integration
 * - UserValidationService: For validation in other modules
 * - UserRepository: For direct data access in other modules
 *
 * ============================================================================
 */
@Module({
  imports: [
    // Cache for query optimization
    CacheModule.register({
      ttl: 3600, // 1 hour default
      max: 1000, // Max items in cache
    }),

    // Database access
    PrismaModule,

    // Logging
    LoggerModule,

    // File uploads for avatars
    UploadsModule,
    CountersModule,
  ],
  controllers: [UsersController],
  providers: [
    // Repository (Data Access Layer)
    UserRepository,

    // Services
    UserValidationService,
    UserManagementAuthorizationService,
    UserService,
    UserQueryService,
  ],
  exports: [
    // Export for use in other modules (Auth, Students, Teachers, Parents, etc.)
    UserService,
    UserQueryService,
    UserValidationService,
    UserManagementAuthorizationService,
    UserRepository,
  ],
})
export class UsersModule {}
