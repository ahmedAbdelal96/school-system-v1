/**
 * Uploads Module
 *
 * This module provides file upload functionality.
 * It imports StorageModule for file storage and uses PrismaService for database operations.
 */

import { Module } from '@nestjs/common';
import { AcademicYearsModule } from '../../academics/academic-years/academic-years.module';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';
import { StorageModule } from '../storage/storage.module';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { CountersModule } from '../../platform/counters/counters.module';
import { UploadsAccessPolicyService } from './uploads-access-policy.service';
import { DataTransferModule } from '../data-transfer/data-transfer.module';

@Module({
  imports: [
    AcademicYearsModule,
    StorageModule, // For file storage operations
    PrismaModule, // For Prisma database access
    CountersModule,
    DataTransferModule, // Spreadsheet import/export (school-scoped)
  ],
  controllers: [UploadsController],
  providers: [UploadsService, UploadsAccessPolicyService],
  exports: [UploadsService], // Export so other modules can use upload functionality
})
export class UploadsModule {}
