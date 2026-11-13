import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../../database/prisma/prisma.module';
import { FeesFinanceModule } from '../../../operations/fees-finance/fees-finance.module';
import { ComplaintsModule } from '../../../engagement/complaints/complaints.module';
import { NotificationsModule } from '../../../engagement/notifications/notifications.module';
import { HomeworkModule } from '../../../academics/homework/homework.module';
import { StudentSelfController } from './student-self.controller';
import { StudentSelfService } from './student-self.service';

@Module({
  imports: [PrismaModule, FeesFinanceModule, ComplaintsModule, NotificationsModule, HomeworkModule],
  controllers: [StudentSelfController],
  providers: [StudentSelfService],
  exports: [StudentSelfService],
})
export class StudentSelfServiceModule {}
