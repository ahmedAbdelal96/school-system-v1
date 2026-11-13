import { Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool } from '../../platform/auth/decorators';
import { QueryNfcCardHistoryDto, QueryNfcUsageDto } from './dto';
import {
  NfcCardHistoryResponseEntity,
  NfcCurrentCardEntity,
  NfcUsageTimelineResponseEntity,
} from './entities';
import { NfcService } from './nfc.service';

@ApiTags('NFC Identity')
@ApiBearerAuth()
@Controller('nfc')
export class NfcIdentityController {
  constructor(private readonly nfcService: NfcService) {}

  @Get('students/:studentId/current-card')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get the current active NFC card for a student' })
  @ApiResponse({ status: 200, type: NfcCurrentCardEntity })
  getCurrentCard(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcCurrentCardEntity> {
    return this.nfcService.getStudentCurrentCard(this.requireSchoolId(schoolId), studentId);
  }

  @Get('students/:studentId/card-history')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get the lifecycle history for a student NFC card assignment' })
  @ApiResponse({ status: 200, type: NfcCardHistoryResponseEntity })
  getStudentHistory(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryNfcCardHistoryDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcCardHistoryResponseEntity> {
    return this.nfcService.getStudentCardHistory(this.requireSchoolId(schoolId), studentId, query ?? {});
  }

  @Get('usage')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get unified NFC usage timeline for the current school' })
  @ApiResponse({ status: 200, type: NfcUsageTimelineResponseEntity })
  getUsageTimeline(
    @Query() query: QueryNfcUsageDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcUsageTimelineResponseEntity> {
    return this.nfcService.getUsageTimeline(this.requireSchoolId(schoolId), query ?? {});
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
