import { Controller, Get, Inject, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { AttendanceReportsService } from './attendance-reports.service';
import {
  QueryAttendanceRiskListDto,
  QueryClassAttendanceStudentsDto,
  QueryClassAttendanceSummaryDto,
  QueryClassSessionReportDto,
  QueryClassSessionStudentsDto,
  QueryDailyMovementReportDto,
  QuerySchoolAttendanceOverviewDto,
  QueryStudentAttendanceHistoryDto,
  QueryStudentAttendanceSummaryDto,
} from './dto';
import {
  AttendanceRiskListResponseEntity,
  ClassAttendanceStudentsResponseEntity,
  ClassAttendanceSummaryResponseEntity,
  ClassAttendanceTrendResponseEntity,
  ClassSessionStudentsResponseEntity,
  ClassSessionSummaryResponseEntity,
  ClassSessionTimetableResponseEntity,
  DailyMovementExceptionsResponseEntity,
  DailyMovementLateArrivalsResponseEntity,
  DailyMovementMissingCheckoutsResponseEntity,
  DailyMovementSummaryResponseEntity,
  SchoolAttendanceOverviewBreakdownResponseEntity,
  SchoolAttendanceOverviewResponseEntity,
  SchoolAttendanceOverviewTrendResponseEntity,
  StudentAttendanceHistoryResponseEntity,
  StudentAttendanceSummaryResponseEntity,
  StudentAttendanceTrendResponseEntity,
} from './entities';

@ApiTags('Attendance Reports')
@Controller('attendance-reports')
export class AttendanceReportsController {
  constructor(
    @Inject(AttendanceReportsService)
    private readonly attendanceReportsService: any,
  ) {}

  @Get('overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school attendance overview summary' })
  @ApiResponse({ status: 200, type: SchoolAttendanceOverviewResponseEntity })
  async getOverview(
    @Query() query: QuerySchoolAttendanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolAttendanceOverviewResponseEntity> {
    return this.attendanceReportsService.getOverviewSummary(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school attendance overview trend' })
  @ApiResponse({ status: 200, type: SchoolAttendanceOverviewTrendResponseEntity })
  async getOverviewTrend(
    @Query() query: QuerySchoolAttendanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolAttendanceOverviewTrendResponseEntity> {
    return this.attendanceReportsService.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get school attendance overview breakdown' })
  @ApiResponse({ status: 200, type: SchoolAttendanceOverviewBreakdownResponseEntity })
  async getOverviewBreakdown(
    @Query() query: QuerySchoolAttendanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<SchoolAttendanceOverviewBreakdownResponseEntity> {
    return this.attendanceReportsService.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('classes/:classId/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class attendance summary' })
  @ApiResponse({ status: 200, type: ClassAttendanceSummaryResponseEntity })
  async getClassSummary(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() query: QueryClassAttendanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassAttendanceSummaryResponseEntity> {
    return this.attendanceReportsService.getClassSummary(classId, query, user, schoolId);
  }

  @Get('classes/:classId/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class attendance trend' })
  @ApiResponse({ status: 200, type: ClassAttendanceTrendResponseEntity })
  async getClassTrend(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() query: QueryClassAttendanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassAttendanceTrendResponseEntity> {
    return this.attendanceReportsService.getClassTrend(classId, query, user, schoolId);
  }

  @Get('classes/:classId/students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class attendance student breakdown' })
  @ApiResponse({ status: 200, type: ClassAttendanceStudentsResponseEntity })
  async getClassStudents(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() query: QueryClassAttendanceStudentsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassAttendanceStudentsResponseEntity> {
    return this.attendanceReportsService.getClassStudents(classId, query, user, schoolId);
  }

  @Get('students/:studentId/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student attendance summary' })
  @ApiResponse({ status: 200, type: StudentAttendanceSummaryResponseEntity })
  async getStudentSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryStudentAttendanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentAttendanceSummaryResponseEntity> {
    return this.attendanceReportsService.getStudentSummary(studentId, query, user, schoolId);
  }

  @Get('students/:studentId/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student attendance trend' })
  @ApiResponse({ status: 200, type: StudentAttendanceTrendResponseEntity })
  async getStudentTrend(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryStudentAttendanceSummaryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentAttendanceTrendResponseEntity> {
    return this.attendanceReportsService.getStudentTrend(studentId, query, user, schoolId);
  }

  @Get('students/:studentId/history')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student attendance history' })
  @ApiResponse({ status: 200, type: StudentAttendanceHistoryResponseEntity })
  async getStudentHistory(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryStudentAttendanceHistoryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<StudentAttendanceHistoryResponseEntity> {
    return this.attendanceReportsService.getStudentHistory(studentId, query, user, schoolId);
  }

  @Get('risks/chronic-absence')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get chronic absence risk list' })
  @ApiResponse({ status: 200, type: AttendanceRiskListResponseEntity })
  async getChronicAbsenceRisks(
    @Query() query: QueryAttendanceRiskListDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AttendanceRiskListResponseEntity> {
    return this.attendanceReportsService.getChronicAbsenceRisks(query, user, schoolId);
  }

  @Get('risks/repeated-lateness')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get repeated lateness risk list' })
  @ApiResponse({ status: 200, type: AttendanceRiskListResponseEntity })
  async getRepeatedLatenessRisks(
    @Query() query: QueryAttendanceRiskListDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AttendanceRiskListResponseEntity> {
    return this.attendanceReportsService.getRepeatedLatenessRisks(query, user, schoolId);
  }

  @Get('risks/low-attendance')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get low attendance threshold risk list' })
  @ApiResponse({ status: 200, type: AttendanceRiskListResponseEntity })
  async getLowAttendanceRisks(
    @Query() query: QueryAttendanceRiskListDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AttendanceRiskListResponseEntity> {
    return this.attendanceReportsService.getLowAttendanceRisks(query, user, schoolId);
  }

  @Get('risks/absenteeism-alerts')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get absenteeism alerts risk list' })
  @ApiResponse({ status: 200, type: AttendanceRiskListResponseEntity })
  async getAbsenteeismAlerts(
    @Query() query: QueryAttendanceRiskListDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AttendanceRiskListResponseEntity> {
    return this.attendanceReportsService.getAbsenteeismAlerts(query, user, schoolId);
  }

  @Get('daily-movement/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get daily movement operational summary' })
  @ApiResponse({ status: 200, type: DailyMovementSummaryResponseEntity })
  async getDailyMovementSummary(
    @Query() query: QueryDailyMovementReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<DailyMovementSummaryResponseEntity> {
    return this.attendanceReportsService.getDailyMovementSummary(query, user, schoolId);
  }

  @Get('daily-movement/late-arrivals')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get daily movement late arrivals operational list' })
  @ApiResponse({ status: 200, type: DailyMovementLateArrivalsResponseEntity })
  async getDailyMovementLateArrivals(
    @Query() query: QueryDailyMovementReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<DailyMovementLateArrivalsResponseEntity> {
    return this.attendanceReportsService.getDailyMovementLateArrivals(query, user, schoolId);
  }

  @Get('daily-movement/missing-checkouts')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get daily movement missing checkout operational list' })
  @ApiResponse({ status: 200, type: DailyMovementMissingCheckoutsResponseEntity })
  async getDailyMovementMissingCheckouts(
    @Query() query: QueryDailyMovementReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<DailyMovementMissingCheckoutsResponseEntity> {
    return this.attendanceReportsService.getDailyMovementMissingCheckouts(query, user, schoolId);
  }

  @Get('daily-movement/exceptions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get daily movement operational exceptions' })
  @ApiResponse({ status: 200, type: DailyMovementExceptionsResponseEntity })
  async getDailyMovementExceptions(
    @Query() query: QueryDailyMovementReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<DailyMovementExceptionsResponseEntity> {
    return this.attendanceReportsService.getDailyMovementExceptions(query, user, schoolId);
  }

  @Get('class-sessions/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class session summary' })
  @ApiResponse({ status: 200, type: ClassSessionSummaryResponseEntity })
  async getClassSessionSummary(
    @Query() query: QueryClassSessionReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSessionSummaryResponseEntity> {
    return this.attendanceReportsService.getClassSessionSummary(query, user, schoolId);
  }

  @Get('class-sessions/by-timetable')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class session distribution by timetable' })
  @ApiResponse({ status: 200, type: ClassSessionTimetableResponseEntity })
  async getClassSessionByTimetable(
    @Query() query: QueryClassSessionReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSessionTimetableResponseEntity> {
    return this.attendanceReportsService.getClassSessionByTimetable(query, user, schoolId);
  }

  @Get('class-sessions/marking-completion')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get class session marking completion report' })
  @ApiResponse({ status: 200, type: ClassSessionTimetableResponseEntity })
  async getClassSessionMarkingCompletion(
    @Query() query: QueryClassSessionReportDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSessionTimetableResponseEntity> {
    return this.attendanceReportsService.getClassSessionMarkingCompletion(query, user, schoolId);
  }

  @Get('class-sessions/students')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get per-session student attendance rows' })
  @ApiResponse({ status: 200, type: ClassSessionStudentsResponseEntity })
  async getClassSessionStudents(
    @Query() query: QueryClassSessionStudentsDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSessionStudentsResponseEntity> {
    return this.attendanceReportsService.getClassSessionStudents(query, user, schoolId);
  }
}
