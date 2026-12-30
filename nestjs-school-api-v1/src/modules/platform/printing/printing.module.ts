import { Module } from '@nestjs/common';
import { PrintingController } from './printing.controller';
import { GovExportService } from './services/gov-export.service';
import { PrintingService } from './services/printing.service';
import { TaxService } from './services/tax.service';
import { FeesTaxController } from './fees-tax.controller';

/**
 * Unified printing + government export (طباعة ومخرجات حكومية):
 * print identity configured once, print log, honest PDF capability,
 * and per-school government export templates/columns/preview/CSV.
 */
@Module({
  controllers: [PrintingController, FeesTaxController],
  providers: [PrintingService, GovExportService, TaxService],
  exports: [TaxService, PrintingService],
})
export class PrintingModule {}
