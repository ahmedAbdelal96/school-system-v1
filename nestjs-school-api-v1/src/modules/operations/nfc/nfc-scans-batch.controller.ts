import { Body, Controller, ForbiddenException, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { ProcessPendingNfcScansDto } from './dto';
import { NfcService } from './nfc.service';

@ApiTags('NFC Scans')
@ApiBearerAuth()
@Controller('nfc/scans')
export class NfcScansBatchController {
  constructor(private readonly nfcService: NfcService) {}

  @Post('process-pending')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Process pending NFC scan events into gate attendance records' })
  @ApiResponse({ status: 200 })
  processPending(
    @Body() dto: ProcessPendingNfcScansDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<{
    processedCount: number;
    results: Array<{
      eventId: string;
      status: string;
      attendanceId?: string | null;
      reason?: string | null;
    }>;
  }> {
    return this.nfcService.processPendingNfcScans(this.requireSchoolId(schoolId), dto, userId);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
