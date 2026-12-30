import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Put,
  Query,
  Request,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators';
import { CurrentSchool } from '../auth/decorators/current-school.decorator';
import {
  CreatePrintLogDto,
  GovExportDto,
  QueryPrintLogDto,
  UpdateGovColumnsDto,
  UpdatePrintIdentityDto,
} from './dto/printing.dto';
import { GovExportService } from './services/gov-export.service';
import {
  PRINT_ADMIN_ROLES,
  PRINT_STAFF_ROLES,
  printingActorFromRequest,
} from './services/printing-actor';
import { PrintingService } from './services/printing.service';
import { TaxService } from './services/tax.service';
import { UpdateTaxSettingsDto } from './dto/tax.dto';

const ADMIN = { roles: PRINT_ADMIN_ROLES, requireSchoolAccess: true };
const STAFF = { roles: PRINT_STAFF_ROLES, requireSchoolAccess: true };

/**
 * Unified printing + government export (طباعة وPDF موحدة ومخرجات
 * حكومية). Identity is configured once by the admin and read by staff
 * who print; settings, print-log review and government export are
 * admin-only. Responses follow the frontend contract literally.
 */
@ApiTags('Printing')
@ApiBearerAuth()
@Controller('printing')
export class PrintingController {
  constructor(
    private readonly printing: PrintingService,
    private readonly govExport: GovExportService,
    private readonly tax: TaxService,
  ) {}

  @Get('identity')
  @Auth(STAFF)
  @ApiOperation({ summary: 'School print identity + print settings' })
  identity(@CurrentSchool() schoolId: string, @Request() req: any) {
    return this.printing.identity(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
    );
  }

  @Patch('identity')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Update print identity/settings (admin)' })
  updateIdentity(
    @Body() dto: UpdatePrintIdentityDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.printing.updateIdentity(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
  }

  @Post('log')
  @Auth(STAFF)
  @ApiOperation({ summary: 'Record printing a sensitive document' })
  logPrint(@Body() dto: CreatePrintLogDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.printing.logPrint(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
  }

  @Get('log')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Print log of my school, with who printed (admin)' })
  listLog(
    @Query() query: QueryPrintLogDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.printing.listLog(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      query,
    );
  }

  @Get('pdf-capability')
  @Auth(STAFF)
  @ApiOperation({ summary: 'Honest server-PDF capability' })
  pdfCapability(@Request() req: any) {
    return this.printing.pdfCapability(printingActorFromRequest(req));
  }

  // ---- Government export -------------------------------------------

  @Get('gov/templates')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Government export templates + saved columns (admin)' })
  govTemplates(@CurrentSchool() schoolId: string, @Request() req: any) {
    return this.govExport.templates(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
    );
  }

  @Patch('gov/columns')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Save export columns for a template (admin)' })
  updateGovColumns(
    @Body() dto: UpdateGovColumnsDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.govExport.updateColumns(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
  }

  @Post('gov/preview')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Preview export rows + missing data (admin)' })
  govPreview(@Body() dto: GovExportDto, @CurrentSchool() schoolId: string, @Request() req: any) {
    return this.govExport.preview(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
  }

  @Post('gov/export')
  @Auth(ADMIN)
  @ApiOperation({
    summary: 'Export CSV (UTF-8 BOM); 422 with missing list unless confirmed (admin)',
  })
  async govExportFile(
    @Body() dto: GovExportDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    const file = await this.govExport.exportCsv(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
    return new StreamableFile(file.content, {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${file.fileName}"`,
      length: file.content.length,
    });
  }

  // ---- Tax settings (إعدادات الضريبة ZATCA/ETA) ---------------------

  @Get('tax-settings')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Per-school tax settings (admin)' })
  taxSettings(@CurrentSchool() schoolId: string, @Request() req: any) {
    return this.tax.getSettings(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
    );
  }

  @Put('tax-settings')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Save per-school tax settings (admin)' })
  updateTaxSettings(
    @Body() dto: UpdateTaxSettingsDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.tax.updateSettings(
      this.printing.requireSchool(schoolId),
      printingActorFromRequest(req),
      dto,
    );
  }
}
