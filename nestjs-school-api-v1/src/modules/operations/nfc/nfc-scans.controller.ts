import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { ApplyGateAttendanceDto, ResolveNfcScanEventQueryDto } from './dto';
import { AttendanceEntity } from '../../academics/attendance/entities';
import { NfcScanResolutionEntity } from './entities';
import { NfcService } from './nfc.service';

@ApiTags('NFC Scans')
@ApiBearerAuth()
@Controller('nfc/scans/events')
export class NfcScansController {
  constructor(private readonly nfcService: NfcService) {}

  @Post(':eventId/resolve')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Resolve an NFC scan device event to a tag and student' })
  @ApiResponse({ status: 200, type: NfcScanResolutionEntity })
  resolveEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Query() query: ResolveNfcScanEventQueryDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<NfcScanResolutionEntity> {
    return this.nfcService.resolveNfcScanEvent(this.requireSchoolId(schoolId), eventId, {
      retry: query.retry === 'true',
      userId,
    });
  }

  @Get(':eventId/resolution')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get the current resolution for an NFC scan event' })
  @ApiResponse({ status: 200, type: NfcScanResolutionEntity })
  getResolution(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcScanResolutionEntity> {
    return this.nfcService.getNfcScanEventResolution(this.requireSchoolId(schoolId), eventId);
  }

  @Get(':eventId/snapshot')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get the immutable NFC scan snapshot for an event' })
  @ApiResponse({ status: 200, type: NfcScanResolutionEntity })
  getSnapshot(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<NfcScanResolutionEntity> {
    return this.nfcService.getNfcScanEventSnapshot(this.requireSchoolId(schoolId), eventId);
  }

  @Post(':eventId/apply-gate-attendance')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Apply a resolved NFC scan event to a gate attendance record' })
  @ApiResponse({ status: 200, type: AttendanceEntity })
  applyGateAttendance(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: ApplyGateAttendanceDto,
    @CurrentSchool() schoolId?: string | null,
    @CurrentUser('id') userId?: string,
  ): Promise<AttendanceEntity> {
    return this.nfcService.applyGateAttendance(this.requireSchoolId(schoolId), eventId, dto, userId);
  }

  private requireSchoolId(schoolId?: string | null): string {
    if (!schoolId) {
      throw new ForbiddenException('School context is required');
    }

    return schoolId;
  }
}
