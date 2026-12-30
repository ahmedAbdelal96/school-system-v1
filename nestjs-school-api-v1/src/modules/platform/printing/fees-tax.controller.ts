import { Controller, Get, Param, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators';
import { CurrentSchool } from '../auth/decorators/current-school.decorator';
import { PRINT_ADMIN_ROLES, printingActorFromRequest } from './services/printing-actor';
import { PrintingService } from './services/printing.service';
import { TaxService } from './services/tax.service';

const ADMIN = { roles: PRINT_ADMIN_ROLES, requireSchoolAccess: true };

/**
 * Simplified tax invoice at the contract path
 * GET /fees/invoices/:id/tax-invoice (admin, school-scoped).
 * The same handler is also exposed under the existing fees module
 * prefix GET /fees-finance/invoices/:id/tax-invoice.
 */
@ApiTags('Fees Finance')
@ApiBearerAuth()
@Controller('fees')
export class FeesTaxController {
  constructor(
    private readonly printing: PrintingService,
    private readonly tax: TaxService,
  ) {}

  @Get('invoices/:id/tax-invoice')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Simplified tax invoice with ZATCA QR / ETA document (admin)' })
  taxInvoice(@Param('id') id: string, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.tax.taxInvoice(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      id,
    );
  }
}
