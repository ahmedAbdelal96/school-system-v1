import { Module } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TeacherSubjectsController } from './teacher-subjects.controller';
import { TeacherSubjectsService } from './teacher-subjects.service';
import { CountersModule } from '../../platform/counters/counters.module';

@Module({
  imports: [CountersModule],
  controllers: [TeacherSubjectsController],
  providers: [TeacherSubjectsService, PrismaService],
  exports: [TeacherSubjectsService],
})
export class TeacherSubjectsModule {}
