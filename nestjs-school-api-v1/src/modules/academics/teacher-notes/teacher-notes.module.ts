import { Module } from '@nestjs/common';
import { TeacherNotesService } from './teacher-notes.service';
import { TeacherNotesController } from './teacher-notes.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';
import { CountersModule } from '../../platform/counters/counters.module';

@Module({
  imports: [PrismaModule, LoggerModule, CountersModule],
  controllers: [TeacherNotesController],
  providers: [TeacherNotesService],
  exports: [TeacherNotesService],
})
export class TeacherNotesModule {}
