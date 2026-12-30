import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { FeesFinanceService } from '../../operations/fees-finance/fees-finance.service';
import { ParentValidationService } from './services/parent-validation.service';
import { StudentSelfService } from '../students/self-service/student-self.service';
import { StudentSelfQueryDto } from '../students/self-service/dto/student-self-service.dto';
import {
  QueryFinanceAudienceListDto,
  QueryStudentLedgerDto,
} from '../../operations/fees-finance/dto';
import {
  ChildrenOverviewService,
  ChildrenOverviewResponse,
  ChildOverview,
} from './services/dashboard/children-overview.service';
import {
  ChildGradesService,
  ChildGradesResponse,
  ChildGradesSummary,
} from './services/dashboard/child-grades.service';
import {
  ChildAttendanceService,
  ChildAttendanceResponse,
  MonthlyAttendance,
} from './services/dashboard/child-attendance.service';
import { AttendanceLocationType } from '@prisma/client';

@ApiTags('Parent Dashboard')
@ApiBearerAuth()
@Controller('parents/dashboard')
export class ParentDashboardController {
  constructor(
    private readonly childrenOverviewService: ChildrenOverviewService,
    private readonly childGradesService: ChildGradesService,
    private readonly childAttendanceService: ChildAttendanceService,
    private readonly parentValidationService: ParentValidationService,
    private readonly feesFinanceService: FeesFinanceService,
    private readonly studentSelfService: StudentSelfService,
  ) {}

  // ==================== OVERVIEW ====================

  @Get('children-overview')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get overview of all children for the logged-in parent' })
  @ApiResponse({
    status: 200,
    description: 'Children overview retrieved successfully',
  })
  async getChildrenOverview(
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ChildrenOverviewResponse> {
    return this.childrenOverviewService.getChildrenOverview(userId, schoolId);
  }

  @Get('children/:studentId/overview')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get detailed overview for a specific child' })
  @ApiResponse({
    status: 200,
    description: 'Child overview retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildOverview(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ChildOverview> {
    return this.childrenOverviewService.getChildOverview(userId, studentId, schoolId);
  }

  @Get('children/:studentId/homework')
  @Auth({ roles: ['PARENT'], requireSchoolAccess: true })
  async getChildHomework(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query() query: StudentSelfQueryDto,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.studentSelfService.getHomework(studentId, schoolId, query);
  }

  @Get('children/:studentId/timetable')
  @Auth({ roles: ['PARENT'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get weekly timetable for a linked child' })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildTimetable(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return { data: await this.studentSelfService.getTimetable(studentId, schoolId) };
  }

  // ==================== GRADES ====================

  @Get('children/:studentId/grades')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get grades for a specific child' })
  @ApiQuery({ name: 'subjectId', required: false, description: 'Filter by subject' })
  @ApiQuery({ name: 'examType', required: false, description: 'Filter by exam type' })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page' })
  @ApiResponse({
    status: 200,
    description: 'Grades retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildGrades(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('subjectId') subjectId?: string,
    @Query('examType') examType?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ChildGradesResponse> {
    return this.childGradesService.getChildGrades(userId, schoolId, studentId, {
      subjectId,
      examType,
      academicYearId,
      termId,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('children/:studentId/grades/summary')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get grades summary for a specific child' })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  @ApiResponse({
    status: 200,
    description: 'Grades summary retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildGradesSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ): Promise<ChildGradesSummary> {
    return this.childGradesService.getChildGradesSummary(
      userId,
      schoolId,
      studentId,
      academicYearId,
      termId,
    );
  }

  @Get('children/:studentId/grades/ranking')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get class ranking for a specific child' })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  @ApiResponse({
    status: 200,
    description: 'Class ranking retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildClassRanking(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ): Promise<{
    rank: number;
    totalStudents: number;
    percentile: number;
    averageGrade: number;
    classAverage: number;
  }> {
    return this.childGradesService.getChildClassRanking(
      userId,
      schoolId,
      studentId,
      academicYearId,
      termId,
    );
  }

  // ==================== ATTENDANCE ====================

  @Get('children/:studentId/attendance')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get attendance records for a specific child' })
  @ApiQuery({ name: 'dateFrom', required: false, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'dateTo', required: false, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by status' })
  @ApiQuery({
    name: 'locationType',
    required: false,
    description: 'Filter by location type (Bus, SchoolGate, Class, etc.)',
  })
  @ApiQuery({ name: 'page', required: false, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page' })
  @ApiResponse({
    status: 200,
    description: 'Attendance records retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildAttendance(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('status') status?: string,
    @Query('locationType') locationType?: AttendanceLocationType,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ChildAttendanceResponse> {
    return this.childAttendanceService.getChildAttendance(userId, schoolId, studentId, {
      dateFrom,
      dateTo,
      status,
      locationType,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('children/:studentId/attendance/monthly')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get monthly attendance summary for a specific child' })
  @ApiQuery({ name: 'year', required: false, description: 'Year (default: current year)' })
  @ApiResponse({
    status: 200,
    description: 'Monthly attendance retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildMonthlyAttendance(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('year') year?: number,
  ): Promise<MonthlyAttendance[]> {
    return this.childAttendanceService.getChildMonthlyAttendance(
      userId,
      schoolId,
      studentId,
      year ? Number(year) : undefined,
    );
  }

  @Get('children/:studentId/bus-attendance')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get bus attendance for a specific child' })
  @ApiQuery({ name: 'dateFrom', required: false, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'dateTo', required: false, description: 'End date (YYYY-MM-DD)' })
  @ApiResponse({
    status: 200,
    description: 'Bus attendance retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'No access to this student' })
  async getChildBusAttendance(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ): Promise<any> {
    return this.childAttendanceService.getChildBusAttendance(userId, schoolId, studentId, {
      dateFrom,
      dateTo,
    });
  }

  // ==================== FINANCE (READ-ONLY) ====================

  @Get('children-overview/finance')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get finance overview for all linked children (read-only)' })
  async getChildrenFinanceOverview(@CurrentUser('id') userId: string, @CurrentSchool() schoolId: string) {
    return this.feesFinanceService.getParentChildrenFinanceOverview(userId, schoolId);
  }

  @Get('children/:studentId/finance/summary')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get finance summary for linked child (read-only)' })
  async getChildFinanceSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.getAudienceFinanceSummary(studentId, schoolId);
  }

  @Get('children/:studentId/finance/invoices')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get linked child invoices (read-only)' })
  async getChildFinanceInvoices(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryFinanceAudienceListDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.listAudienceInvoices(studentId, query, schoolId);
  }

  @Get('children/:studentId/finance/invoices/:invoiceId')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get linked child invoice details (read-only)' })
  async getChildFinanceInvoiceDetails(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.getAudienceInvoiceDetails(studentId, invoiceId, schoolId);
  }

  @Get('children/:studentId/finance/installments')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get linked child installments (read-only)' })
  async getChildFinanceInstallments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryFinanceAudienceListDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.listAudienceInstallments(studentId, query, schoolId);
  }

  @Get('children/:studentId/finance/payments')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get linked child payments history (read-only)' })
  async getChildFinancePayments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryFinanceAudienceListDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.listAudiencePayments(studentId, query, schoolId);
  }

  @Get('children/:studentId/finance/ledger')
  @Auth({ roles: ['PARENT'] })
  @ApiOperation({ summary: 'Get linked child ledger timeline (read-only)' })
  async getChildFinanceLedger(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: QueryStudentLedgerDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    await this.parentValidationService.validateParentHasChild(userId, studentId, schoolId);
    return this.feesFinanceService.getAudienceLedger(studentId, query, schoolId);
  }
}
