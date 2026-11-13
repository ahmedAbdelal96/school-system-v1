import { Module } from '@nestjs/common';
import { MedicalRecordsService } from './medical-records.service';
import { MedicalRecordsController } from './medical-records.controller';
import { PrismaModule } from '../../../database/prisma/prisma.module';
import { LoggerModule } from '../../../logger/logger.module';

@Module({
  imports: [PrismaModule, LoggerModule],
  providers: [MedicalRecordsService],
  controllers: [MedicalRecordsController],
  exports: [MedicalRecordsService], // للاستخدام من موديولز أخرى
})
export class MedicalRecordsModule {}
