import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { DuplicateStrategy, ImportType } from './import-validation';
import { DataTransferService, ExportType } from './data-transfer.service';

const IMPORT_TYPES: ImportType[] = ['students', 'teachers', 'opening-balances'];
const EXPORT_TYPES: ExportType[] = ['students', 'teachers', 'attendance', 'fees', 'grades'];

/**
 * Import/export for the school's own data only. The school always comes from
 * the authenticated context — a schoolId in the body/query is never accepted.
 * Sensitive exports (national IDs, fees, grades) stay with school leadership;
 * fees additionally allow the accountant.
 */
@ApiTags('Data Transfer')
@ApiBearerAuth()
@Controller('data-transfer')
export class DataTransferController {
  constructor(private readonly service: DataTransferService) {}

  @Post('import/:type/preview')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Validate spreadsheet rows before importing (writes nothing)' })
  preview(
    @Param('type') type: string,
    @Body() body: { rows?: unknown },
    @CurrentSchool() schoolId?: string,
  ) {
    return this.service.preview(this.importType(type), schoolId, body?.rows);
  }

  @Post('import/:type/commit')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Import validated rows in one transaction' })
  commit(
    @Param('type') type: string,
    @Body() body: { rows?: unknown; duplicateStrategy?: DuplicateStrategy },
    @CurrentSchool() schoolId?: string,
    @CurrentUser('id') userId?: string,
  ) {
    const strategy = body?.duplicateStrategy === 'fail' ? 'fail' : 'skip';
    return this.service.commit(this.importType(type), schoolId, userId ?? '', body?.rows, strategy);
  }

  @Get('export/:type')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'ACCOUNTANT'] })
  @ApiOperation({ summary: 'Export a school-scoped list as rows for Excel/CSV/print' })
  export(
    @Param('type') type: string,
    @Query('classId') classId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('overdueOnly') overdueOnly?: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: { roles?: string[] },
  ) {
    const exportType = this.exportType(type);
    // Accountants get fees only; student/grade/attendance lists carry
    // sensitive personal data and stay with school leadership.
    const roles = (user?.roles ?? []).map((r) => r.toUpperCase());
    const isLeadership =
      roles.includes('ADMIN') ||
      roles.includes('PRINCIPAL') ||
      roles.includes('SUPERADMIN') ||
      roles.includes('ITSUPPORT');
    if (!isLeadership && exportType !== 'fees') {
      throw new BadRequestException('هذا التصدير متاح لإدارة المدرسة فقط');
    }
    return this.service.exportData(exportType, schoolId, {
      classId: classId || undefined,
      from: from || undefined,
      to: to || undefined,
      overdueOnly: overdueOnly === 'true',
    });
  }

  private importType(type: string): ImportType {
    if (!IMPORT_TYPES.includes(type as ImportType)) {
      throw new BadRequestException('نوع الاستيراد غير معروف');
    }
    return type as ImportType;
  }

  private exportType(type: string): ExportType {
    if (!EXPORT_TYPES.includes(type as ExportType)) {
      throw new BadRequestException('نوع التصدير غير معروف');
    }
    return type as ExportType;
  }
}
