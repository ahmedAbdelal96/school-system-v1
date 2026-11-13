import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryHomeworkOverviewDto } from './dto';
import {
  HomeworkAssignmentBacklogResponseEntity,
  HomeworkGradingBacklogResponseEntity,
  HomeworkOverviewAssignmentsResponseEntity,
  HomeworkOverviewBreakdownResponseEntity,
  HomeworkOverviewResponseEntity,
  HomeworkOverviewTrendResponseEntity,
  HomeworkRiskFollowUpResponseEntity,
  HomeworkStudentDetailResponseEntity,
  HomeworkStudentSummaryResponseEntity,
  HomeworkTeacherDrilldownResponseEntity,
} from './entities';
import { HomeworkReportsService } from './homework-reports.service';

@ApiTags('Homework Reports')
@Controller('homework-reports')
export class HomeworkReportsController {
  constructor(
    @Inject(HomeworkReportsService)
    private readonly homeworkReportsService: HomeworkReportsService,
  ) {}

  @Get('overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school homework overview summary' })
  @ApiResponse({ status: 200, type: HomeworkOverviewResponseEntity })
  getOverview(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkOverviewResponseEntity> {
    return this.homeworkReportsService.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school homework overview trend' })
  @ApiResponse({ status: 200, type: HomeworkOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkOverviewTrendResponseEntity> {
    return this.homeworkReportsService.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school homework overview breakdown' })
  @ApiResponse({ status: 200, type: HomeworkOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkOverviewBreakdownResponseEntity> {
    return this.homeworkReportsService.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/assignments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school homework overview assignment rows' })
  @ApiResponse({ status: 200, type: HomeworkOverviewAssignmentsResponseEntity })
  getOverviewAssignments(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkOverviewAssignmentsResponseEntity> {
    return this.homeworkReportsService.getOverviewAssignments(query, user, schoolId);
  }

  @Get('operational/grading-backlog')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get grading backlog operational view' })
  @ApiResponse({ status: 200, type: HomeworkGradingBacklogResponseEntity })
  getGradingBacklog(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkGradingBacklogResponseEntity> {
    return this.homeworkReportsService.getGradingBacklog(query, user, schoolId);
  }

  @Get('operational/assignment-backlog')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get assignment backlog operational view' })
  @ApiResponse({ status: 200, type: HomeworkAssignmentBacklogResponseEntity })
  getAssignmentBacklog(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkAssignmentBacklogResponseEntity> {
    return this.homeworkReportsService.getAssignmentBacklog(query, user, schoolId);
  }

  @Get('operational/teacher-drilldown')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get teacher homework operational drilldown' })
  @ApiResponse({ status: 200, type: HomeworkTeacherDrilldownResponseEntity })
  getTeacherDrilldown(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkTeacherDrilldownResponseEntity> {
    return this.homeworkReportsService.getTeacherDrilldown(query, user, schoolId);
  }

  @Get('operational/students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student-level homework operational summary' })
  @ApiResponse({ status: 200, type: HomeworkStudentSummaryResponseEntity })
  getStudentSummary(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkStudentSummaryResponseEntity> {
    return this.homeworkReportsService.getStudentSummary(query, user, schoolId);
  }

  @Get('operational/students/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get detailed student homework operational view' })
  @ApiResponse({ status: 200, type: HomeworkStudentDetailResponseEntity })
  getStudentDetail(
    @Param('studentId') studentId: string,
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkStudentDetailResponseEntity> {
    return this.homeworkReportsService.getStudentDetail(studentId, query, user, schoolId);
  }

  @Get('operational/risk-follow-up')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get risk-oriented homework follow-up list' })
  @ApiResponse({ status: 200, type: HomeworkRiskFollowUpResponseEntity })
  getRiskFollowUp(
    @Query() query: QueryHomeworkOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkRiskFollowUpResponseEntity> {
    return this.homeworkReportsService.getRiskFollowUp(query, user, schoolId);
  }
}
