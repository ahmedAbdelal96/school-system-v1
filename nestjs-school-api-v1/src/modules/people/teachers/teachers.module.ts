import { Module, forwardRef } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { TeachersController } from './teachers.controller';
import { TeacherService } from './services/teacher.service';
import { TeacherQueryService } from './services/teacher-query.service';
import { TeacherBulkService } from './services/teacher-bulk.service';
import { TeacherValidationService } from './services/teacher-validation.service';
import { TeacherRepository } from './repositories/teacher.repository';
import { UsersModule } from '../../platform/users/users.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { ClassSubjectsModule } from '../../academics/class-subjects/class-subjects.module';
import { StudentsModule } from '../students/students.module';

/**
 * ============================================================================
 * TEACHERS MODULE
 * ============================================================================
 *
 * **Purpose**: Teacher persona management
 *
 * **Architecture**:
 * - Repository Pattern: TeacherRepository (data access layer)
 * - CQRS Pattern: Separate read/write services
 * - Service Layer: 4 focused services (CRUD, Query, Bulk, Validation)
 * - Caching: Intelligent caching for read operations
 * - Transactions: All mutations in Prisma transactions
 * - Soft Delete: Audit trail with deletedAt, deletedBy
 *
 * **Services**:
 * 1. TeacherRepository - Data access layer with transaction support
 * 2. TeacherValidationService - Business rules and validation logic
 * 3. TeacherService - CRUD operations (Create, Delete, Restore)
 * 4. TeacherQueryService - Read operations with caching (Find, Search, List)
 * 5. TeacherBulkService - Bulk operations in transactions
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
 * **Business Rules**:
 * - Teacher is a Persona (not a Role)
 * - One teacher record per user per school
 * - User must have Teacher role
 * - Cannot delete teacher with active assignments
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

    // Users Module - For creating user accounts with teachers
    forwardRef(() => UsersModule),
    ClassSubjectsModule,
    StudentsModule,
  ],

  controllers: [TeachersController],

  providers: [
    // Repository Layer (Data Access)
    TeacherRepository,
    PrismaService,

    // Service Layer (Business Logic)
    TeacherValidationService, // Must be first (other services depend on it)
    TeacherService, // CRUD operations
    TeacherQueryService, // Read operations with caching
    TeacherBulkService, // Bulk operations
  ],

  exports: [
    // Export services for use by other modules
    TeacherService,
    TeacherQueryService,
    TeacherBulkService,
    TeacherRepository,
    TeacherValidationService,
  ],
})
export class TeachersModule {}
