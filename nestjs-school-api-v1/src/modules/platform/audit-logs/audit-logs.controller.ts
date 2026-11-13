import { Controller, Get, Query, Param, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { AuditLogsService } from './audit-logs.service';
import { QueryAuditLogsDto } from './dto';
import { AuditLogEntity, AuditLogSummaryEntity, PaginatedAuditLogsResponse } from './entities';
import { Auth, CurrentUser } from '../auth/decorators';

@ApiTags('Audit Logs')
@Controller('audit-logs')
@ApiBearerAuth()
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  /**
   * @desc Search in Audit Logs
   * @param query - The query parameters
   * @returns The audit logs
   */
  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['audit:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Search in Audit Logs',
    description: 'Get audit logs with advanced search and filtering capabilities',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Audit logs retrieved successfully',
    type: PaginatedAuditLogsResponse,
  })
  async findAuditLogs(
    @Query() query: QueryAuditLogsDto,
    @CurrentUser() currentUser: any,
  ): Promise<PaginatedAuditLogsResponse> {
    return this.auditLogsService.findAuditLogs(query, currentUser?.schoolId);
  }
  /**
   * @desc Get a single audit log by ID
   * @param logId
   * @returns
   */

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    permissions: ['audit:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Detailed Audit Log',
    description: 'Get detailed audit log with all changes',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Audit log retrieved successfully',
    type: AuditLogEntity,
  })
  async findAuditLogById(
    @Param('id') logId: string,
    @CurrentUser() currentUser: any,
  ): Promise<AuditLogEntity> {
    return this.auditLogsService.findAuditLogById(logId, currentUser?.schoolId);
  }

  @Get('stats/overview')
  @Auth({
    permissions: ['audit:stats:read'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Audit Log Statistics',
    description: 'Comprehensive statistics about system activity and audit logs',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Audit log statistics retrieved successfully',
    type: AuditLogSummaryEntity,
  })
  async getAuditStats(@CurrentUser() currentUser: any): Promise<AuditLogSummaryEntity> {
    return this.auditLogsService.getAuditStats(currentUser?.schoolId);
  }

  @Get('export/data')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['audit:export'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Export Audit Logs',
    description: 'Export audit logs in JSON format for analysis',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Audit logs exported successfully',
  })
  async exportAuditLogs(
    @Query() query: QueryAuditLogsDto,
    @CurrentUser() currentUser: any,
  ): Promise<any[]> {
    return this.auditLogsService.exportAuditLogs(query, currentUser?.schoolId);
  }

  // ===============================
  // ADMIN ONLY ENDPOINTS
  // ===============================

  @Get('admin/all')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({
    summary: 'All Audit Logs',
    description: 'Get all audit logs in the system without school filtering',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'All audit logs retrieved successfully',
    type: PaginatedAuditLogsResponse,
  })
  async findAllAuditLogs(@Query() query: QueryAuditLogsDto): Promise<PaginatedAuditLogsResponse> {
    return this.auditLogsService.findAuditLogs(query);
  }

  @Get('admin/stats/global')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({
    summary: 'Global Audit Log Statistics',
    description: 'Comprehensive statistics about all audit logs in the system',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Global audit log statistics retrieved successfully',
    type: AuditLogSummaryEntity,
  })
  async getGlobalAuditStats(): Promise<AuditLogSummaryEntity> {
    return this.auditLogsService.getAuditStats();
  }

  @Get('admin/export/all')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
  })
  @ApiOperation({
    summary: 'Export All Audit Logs',
    description: 'Export all audit logs in the system',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'All audit logs exported successfully',
  })
  async exportAllAuditLogs(@Query() query: QueryAuditLogsDto): Promise<any[]> {
    return this.auditLogsService.exportAuditLogs(query);
  }
}
