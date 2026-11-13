import { Module } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { SubjectsController } from './subjects.controller';
import { SubjectsService } from './subjects.service';
import { CountersModule } from '../../platform/counters/counters.module';

@Module({
  imports: [CountersModule],
  controllers: [SubjectsController],
  providers: [SubjectsService, PrismaService],
  exports: [SubjectsService],
})
export class SubjectsModule {}
