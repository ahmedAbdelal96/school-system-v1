import { Module } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { GradeCurriculumController } from './grade-curriculum.controller';
import { CurriculumScopeService } from './services/curriculum-scope.service';
import { GradeCurriculumService } from './services/grade-curriculum.service';
import { TeachingAssignmentsService } from './services/teaching-assignments.service';
import { TeachingAssignmentsController } from './teaching-assignments.controller';

/**
 * Phase 1 academic core: grade curriculum (منهج صف) + dated teaching
 * assignments (إسناد تدريس مؤرخ) with matrix, workload and completeness.
 */
@Module({
  controllers: [GradeCurriculumController, TeachingAssignmentsController],
  providers: [
    PrismaService,
    CurriculumScopeService,
    GradeCurriculumService,
    TeachingAssignmentsService,
  ],
  exports: [GradeCurriculumService, TeachingAssignmentsService, CurriculumScopeService],
})
export class CurriculumModule {}
