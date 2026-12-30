import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { ExternalMessagingModule } from '../../engagement/external-messaging/external-messaging.module';
import { StudentAdmissionModule } from '../../people/students/admission/student-admission.module';
import { AdminOperationsController } from './admin-operations.controller';
import { AdminOperationsService } from './admin-operations.service';

@Module({
  imports: [PrismaModule, ExternalMessagingModule, StudentAdmissionModule],
  controllers: [AdminOperationsController],
  providers: [AdminOperationsService],
  exports: [AdminOperationsService],
})
export class AdminOperationsModule {}
