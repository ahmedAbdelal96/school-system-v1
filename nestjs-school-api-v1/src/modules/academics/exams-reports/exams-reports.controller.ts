import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import {
  QueryExamPerformanceSummaryDto,
  QuerySchoolExamOverviewDto,
  QueryStudentExamReportDto,
} from './dto';
import {
  ClassExamPerformanceSummaryResponseEntity,
  SchoolExamOverviewBreakdownResponseEntity,
  SchoolExamOverviewResponseEntity,
  SchoolExamOverviewTrendResponseEntity,
  StudentExamHistoryResponseEntity,
  StudentExamSummaryResponseEntity,
  StudentExamTrendResponseEntity,
  SubjectExamPerformanceSummaryResponseEntity,
} from './entities';
import { ExamsReportsService } from './exams-reports.service';

@ApiTags('Exams Reports')
@Controller('exams-reports')
export class ExamsReportsController {
  constructor(
    @Inject(ExamsReportsService)
    private readonly examsReportsService: ExamsReportsService,
  ) {}

  @Get('overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school exam overview summary' })
  @ApiResponse({ status: 200, type: SchoolExamOverviewResponseEntity })
  getOverview(
    @Query() query: QuerySchoolExamOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolExamOverviewResponseEntity> {
    return this.examsReportsService.getOverviewSummary(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school exam overview trend' })
  @ApiResponse({ status: 200, type: SchoolExamOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QuerySchoolExamOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolExamOverviewTrendResponseEntity> {
    return this.examsReportsService.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school exam overview breakdown' })
  @ApiResponse({ status: 200, type: SchoolExamOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QuerySchoolExamOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolExamOverviewBreakdownResponseEntity> {
    return this.examsReportsService.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('performance/classes')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class-level exam performance summary' })
  @ApiResponse({ status: 200, type: ClassExamPerformanceSummaryResponseEntity })
  getClassPerformance(
    @Query() query: QueryExamPerformanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassExamPerformanceSummaryResponseEntity> {
    return this.examsReportsService.getClassPerformanceSummary(query, user, schoolId);
  }

  @Get('performance/subjects')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get subject-level exam performance summary' })
  @ApiResponse({ status: 200, type: SubjectExamPerformanceSummaryResponseEntity })
  getSubjectPerformance(
    @Query() query: QueryExamPerformanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SubjectExamPerformanceSummaryResponseEntity> {
    return this.examsReportsService.getSubjectPerformanceSummary(query, user, schoolId);
  }

  @Get('students/:studentId/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student exam summary' })
  @ApiResponse({ status: 200, type: StudentExamSummaryResponseEntity })
  getStudentSummary(
    @Param('studentId') studentId: string,
    @Query() query: QueryStudentExamReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentExamSummaryResponseEntity> {
    return this.examsReportsService.getStudentExamSummary(studentId, query, user, schoolId);
  }

  @Get('students/:studentId/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student exam performance trend' })
  @ApiResponse({ status: 200, type: StudentExamTrendResponseEntity })
  getStudentTrend(
    @Param('studentId') studentId: string,
    @Query() query: QueryStudentExamReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentExamTrendResponseEntity> {
    return this.examsReportsService.getStudentExamTrend(studentId, query, user, schoolId);
  }

  @Get('students/:studentId/history')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student exam history rows' })
  @ApiResponse({ status: 200, type: StudentExamHistoryResponseEntity })
  getStudentHistory(
    @Param('studentId') studentId: string,
    @Query() query: QueryStudentExamReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentExamHistoryResponseEntity> {
    return this.examsReportsService.getStudentExamHistory(studentId, query, user, schoolId);
  }
}
