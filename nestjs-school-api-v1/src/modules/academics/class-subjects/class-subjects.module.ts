import { Module } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { ClassSubjectsController } from './class-subjects.controller';
import { ClassSubjectsService } from './class-subjects.service';
import { CountersModule } from '../../platform/counters/counters.module';
import { ClassesModule } from '../classes/classes.module';

@Module({
  imports: [CountersModule, ClassesModule],
  controllers: [ClassSubjectsController],
  providers: [ClassSubjectsService, PrismaService],
  exports: [ClassSubjectsService],
})
export class ClassSubjectsModule {}
