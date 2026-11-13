import { Module } from '@nestjs/common';
import { SchoolsService } from './schools.service';
import { SchoolsController } from './schools.controller';
import { UploadsModule } from '../../operations/uploads/uploads.module';
import { CountersModule } from '../counters/counters.module';

/**
 * Schools Module
 * Manages all endpoints related to schools
 */
@Module({
  imports: [UploadsModule, CountersModule],
  controllers: [SchoolsController],
  providers: [SchoolsService],
  exports: [SchoolsService],
})
export class SchoolsModule {}
