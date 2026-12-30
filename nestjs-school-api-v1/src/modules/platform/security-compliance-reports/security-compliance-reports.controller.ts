import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../auth/decorators';
import { QuerySecurityComplianceOverviewDto } from './dto';
import {
  SecurityComplianceActionQueueResponseEntity,
  SecurityComplianceActorDrilldownResponseEntity,
  SecurityComplianceBreakdownResponseEntity,
  SecurityComplianceDetailsResponseEntity,
  SecurityComplianceFollowUpResponseEntity,
  SecurityComplianceIpDrilldownResponseEntity,
  SecurityComplianceOperationalDetailResponseEntity,
  SecurityComplianceOverviewResponseEntity,
  SecurityComplianceRecurrenceResponseEntity,
  SecurityComplianceTrendResponseEntity,
} from './entities';
import { SecurityComplianceReportsService } from './security-compliance-reports.service';

@ApiTags('Security Compliance Reports')
@Controller('security-compliance-reports')
export class SecurityComplianceReportsController {
  constructor(
    @Inject(SecurityComplianceReportsService)
    private readonly service: SecurityComplianceReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get security/compliance overview summary' })
  @ApiResponse({ status: 200, type: SecurityComplianceOverviewResponseEntity })
  getOverview(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get security/compliance trend' })
  @ApiResponse({ status: 200, type: SecurityComplianceTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get security/compliance breakdown by action/entity/severity' })
  @ApiResponse({ status: 200, type: SecurityComplianceBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get security/compliance actionable details' })
  @ApiResponse({ status: 200, type: SecurityComplianceDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }

  @Get('operational/action-queue')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get alert triage/action queue' })
  @ApiResponse({ status: 200, type: SecurityComplianceActionQueueResponseEntity })
  getActionQueue(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceActionQueueResponseEntity> {
    return this.service.getActionQueue(query, user, schoolId);
  }

  @Get('operational/investigations/actors')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get actor investigation drilldowns' })
  @ApiResponse({ status: 200, type: SecurityComplianceActorDrilldownResponseEntity })
  getActorInvestigations(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceActorDrilldownResponseEntity> {
    return this.service.getActorInvestigations(query, user, schoolId);
  }

  @Get('operational/investigations/ips')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get IP investigation drilldowns' })
  @ApiResponse({ status: 200, type: SecurityComplianceIpDrilldownResponseEntity })
  getIpInvestigations(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceIpDrilldownResponseEntity> {
    return this.service.getIpInvestigations(query, user, schoolId);
  }

  @Get('operational/policy-recurrence')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get policy violation recurrence rows' })
  @ApiResponse({ status: 200, type: SecurityComplianceRecurrenceResponseEntity })
  getPolicyRecurrence(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceRecurrenceResponseEntity> {
    return this.service.getPolicyRecurrence(query, user, schoolId);
  }

  @Get('operational/follow-up/suspicious-actors')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get suspicious actor follow-up list' })
  @ApiResponse({ status: 200, type: SecurityComplianceFollowUpResponseEntity })
  getSuspiciousActorsFollowUp(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceFollowUpResponseEntity> {
    return this.service.getSuspiciousActorsFollowUp(query, user, schoolId);
  }

  @Get('operational/follow-up/suspicious-ips')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get suspicious IP follow-up list' })
  @ApiResponse({ status: 200, type: SecurityComplianceFollowUpResponseEntity })
  getSuspiciousIpsFollowUp(
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceFollowUpResponseEntity> {
    return this.service.getSuspiciousIpsFollowUp(query, user, schoolId);
  }

  @Get('operational/actors/:actorId')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get compliance operational actor detail' })
  @ApiResponse({ status: 200, type: SecurityComplianceOperationalDetailResponseEntity })
  getActorDetail(
    @Param('actorId') actorId: string,
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceOperationalDetailResponseEntity> {
    return this.service.getActorDetail(actorId, query, user, schoolId);
  }

  @Get('operational/ips/:sourceIp')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get compliance operational IP detail' })
  @ApiResponse({ status: 200, type: SecurityComplianceOperationalDetailResponseEntity })
  getIpDetail(
    @Param('sourceIp') sourceIp: string,
    @Query() query: QuerySecurityComplianceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SecurityComplianceOperationalDetailResponseEntity> {
    return this.service.getIpDetail(sourceIp, query, user, schoolId);
  }
}
