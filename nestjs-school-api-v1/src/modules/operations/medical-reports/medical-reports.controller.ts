import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryMedicalOverviewDto } from './dto';
import {
  MedicalActionQueueResponseEntity,
  MedicalConditionFollowUpResponseEntity,
  MedicalHighRiskStudentsResponseEntity,
  MedicalOverviewBreakdownResponseEntity,
  MedicalOperationalStudentDetailResponseEntity,
  MedicalRecurringIncidentResponseEntity,
  MedicalOverviewDetailsResponseEntity,
  MedicalOverviewResponseEntity,
  MedicalSeverityTrendResponseEntity,
  MedicalOverviewTrendResponseEntity,
} from './entities';
import { MedicalReportsService } from './medical-reports.service';

@ApiTags('Medical Reports')
@Controller('medical-reports')
export class MedicalReportsController {
  constructor(
    @Inject(MedicalReportsService)
    private readonly service: MedicalReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medical operations overview summary' })
  @ApiResponse({ status: 200, type: MedicalOverviewResponseEntity })
  getOverview(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medical operations trend' })
  @ApiResponse({ status: 200, type: MedicalOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalOverviewTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medical operations breakdown by grade/class/condition type' })
  @ApiResponse({ status: 200, type: MedicalOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalOverviewBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get active alerts and recent incident detail rows' })
  @ApiResponse({ status: 200, type: MedicalOverviewDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalOverviewDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }

  @Get('operational/action-queue')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medical action queue' })
  @ApiResponse({ status: 200, type: MedicalActionQueueResponseEntity })
  getActionQueue(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalActionQueueResponseEntity> {
    return this.service.getActionQueue(query, user, schoolId);
  }

  @Get('operational/high-risk-students')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get high-risk medical student monitoring view' })
  @ApiResponse({ status: 200, type: MedicalHighRiskStudentsResponseEntity })
  getHighRiskStudents(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalHighRiskStudentsResponseEntity> {
    return this.service.getHighRiskStudents(query, user, schoolId);
  }

  @Get('operational/follow-up/medication-chronic')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medication/chronic follow-up operational list' })
  @ApiResponse({ status: 200, type: MedicalConditionFollowUpResponseEntity })
  getConditionFollowUp(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalConditionFollowUpResponseEntity> {
    return this.service.getConditionFollowUp(query, user, schoolId);
  }

  @Get('operational/follow-up/recurring-incidents')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get recurring incident follow-up operational list' })
  @ApiResponse({ status: 200, type: MedicalRecurringIncidentResponseEntity })
  getRecurringIncidentFollowUp(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalRecurringIncidentResponseEntity> {
    return this.service.getRecurringIncidentFollowUp(query, user, schoolId);
  }

  @Get('operational/severity-trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get medical alert severity trend' })
  @ApiResponse({ status: 200, type: MedicalSeverityTrendResponseEntity })
  getSeverityTrend(
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalSeverityTrendResponseEntity> {
    return this.service.getSeverityTrend(query, user, schoolId);
  }

  @Get('operational/students/:studentId')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Nurse', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get role-scoped operational student medical detail' })
  @ApiResponse({ status: 200, type: MedicalOperationalStudentDetailResponseEntity })
  getOperationalStudentDetail(
    @Param('studentId') studentId: string,
    @Query() query: QueryMedicalOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<MedicalOperationalStudentDetailResponseEntity> {
    return this.service.getOperationalStudentDetail(studentId, query, user, schoolId);
  }
}
