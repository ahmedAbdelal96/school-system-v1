import { Module } from '@nestjs/common';
import { DataTransferController } from './data-transfer.controller';
import { DataTransferService } from './data-transfer.service';

/**
 * Spreadsheet import/export. PrismaModule is global, so no imports are
 * needed. Registered through UploadsModule (file-transfer family) so the
 * feature lands without touching app.module.ts.
 */
@Module({
  controllers: [DataTransferController],
  providers: [DataTransferService],
  exports: [DataTransferService],
})
export class DataTransferModule {}
