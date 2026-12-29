import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../../database/prisma/prisma.module';
import { FeesFinanceModule } from '../../../operations/fees-finance/fees-finance.module';
import { ComplaintsModule } from '../../../engagement/complaints/complaints.module';
import { NotificationsModule } from '../../../engagement/notifications/notifications.module';
import { HomeworkModule } from '../../../academics/homework/homework.module';
import { UploadsModule } from '../../../operations/uploads/uploads.module';
import { StudentSelfController } from './student-self.controller';
import { StudentSelfService } from './student-self.service';
import { AcademicYearsModule } from '../../../academics/academic-years/academic-years.module';

@Module({
  imports: [
    PrismaModule,
    FeesFinanceModule,
    ComplaintsModule,
    NotificationsModule,
    HomeworkModule,
    UploadsModule,
    AcademicYearsModule,
  ],
  controllers: [StudentSelfController],
  providers: [StudentSelfService],
  exports: [StudentSelfService],
})
export class StudentSelfServiceModule {}
