import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../engagement/notifications/notifications.module';
import { CurriculumModule } from '../curriculum/curriculum.module';
import { AssessmentController } from './assessment.controller';
import { AssessmentScopeService } from './services/assessment-scope.service';
import { CertificatesService } from './services/certificates.service';
import { ControlService } from './services/control.service';
import { GradeFlowService } from './services/grade-flow.service';
import { MatrixService } from './services/matrix.service';
import { PoliciesService } from './services/policies.service';

/**
 * Assessment policy, grade matrix, term results, published certificate
 * snapshots and control (كنترول). GradeFlowService is exported so exam
 * results and homework grading flow into component grades with no
 * duplicate entry.
 */
@Module({
  imports: [CurriculumModule, NotificationsModule],
  controllers: [AssessmentController],
  providers: [
    AssessmentScopeService,
    GradeFlowService,
    PoliciesService,
    MatrixService,
    CertificatesService,
    ControlService,
  ],
  exports: [GradeFlowService, AssessmentScopeService],
})
export class AssessmentModule {}
