import {
  ForbiddenException,
  NotFoundException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Put,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { StudentService } from './services/student.service';
import { StudentQueryService } from './services/student-query.service';
import { StudentBulkService } from './services/student-bulk.service';
import { StudentStatisticsService } from './services/student-statistics.service';
import { StudentIntelligenceService } from './services/student-intelligence.service';
import { StudentProfile360Service } from './services/student-profile360.service';
import {
  StudentProfile360QueryDto,
  StudentTimelineV2QueryDto,
  UpsertStudentHealthProfileDto,
} from './dto/student-profile360.dto';
import { UpdateStudentDto, QueryStudentsDto } from './dto';
import { StudentTimelineQueryDto } from './dto/student-statistics.dto';
import { canViewStudentFinance } from './utils/student-data-access';
import { BulkDeleteStudentsDto } from './dto/bulk-delete-students.dto';
import { BulkUpdateStatusDto } from './dto/bulk-update-status.dto';
import { BulkPromoteDto } from './dto/bulk-promote.dto';
import {
  ApiGetStudents,
  ApiGetStudent,
  ApiUpdateStudent,
  ApiDeleteStudent,
  ApiRestoreStudent,
  ApiBulkDeleteStudents,
  ApiBulkUpdateStatus,
  ApiBulkPromote,
  ApiGetStudentStatistics,
  ApiGetDashboardStatistics,
} from './decorators/student-swagger.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import { FeesFinanceService } from '../../operations/fees-finance/fees-finance.service';
import {
  ConfirmAudiencePaymentIntentDto,
  CreateAudiencePaymentIntentDto,
} from '../../operations/fees-finance/dto';

/**
 * ============================================================================
 * STUDENTS CONTROLLER
 * ============================================================================
 *
 * **Purpose**: HTTP routing layer ONLY
 *
 * **Responsibilities**:
 * - Route HTTP requests to appropriate services
 * - Extract parameters from request
 * - Format success responses
 * - Apply Swagger documentation
 * - NO business logic (delegated to services)
 *
 * **Benefits of Simplified Controller**:
 * ✅ Routing only (~150 lines vs 353 lines)
 * ✅ Clean separation of concerns
 * ✅ Easy to test
 * ✅ Swagger docs centralized in decorators
 * ✅ Service layer handles all logic
 *
 * **Architecture**:
 * - StudentService → CRUD operations (Create, Update, Delete, Restore)
 * - StudentQueryService → Read operations (Find, Search, List)
 * - StudentBulkService → Bulk operations (Bulk Delete, Update, Assign, Promote)
 * - StudentStatisticsService → Analytics (Individual stats, Dashboard stats)
 *
 * ============================================================================
 */

@ApiTags('Students')
@ApiBearerAuth()
@Controller('students')
export class StudentsController {
  constructor(
    private readonly studentService: StudentService,
    private readonly queryService: StudentQueryService,
    private readonly bulkService: StudentBulkService,
    private readonly statisticsService: StudentStatisticsService,
    private readonly intelligenceService: StudentIntelligenceService,
    private readonly profile360Service: StudentProfile360Service,
    private readonly feesFinanceService: FeesFinanceService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  /**
   * Create student WITH a new user account
   *
   * Use this when creating a student who needs system access (login capability).
   * This creates both the User account and Student profile in one transaction.
   */
  @Get()
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin', 'Nurse', 'Counselor', 'Receptionist', 'Security'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiGetStudents()
  async findAll(@Query() query: QueryStudentsDto, @CurrentSchool() schoolId?: string) {
    const result = await this.queryService.findAll({
      ...query,
      schoolId,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
      message: 'Students retrieved successfully',
    };
  }

  @Get(':id')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin', 'Nurse', 'Counselor', 'Receptionist', 'Security'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiGetStudent()
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentSchool() schoolId?: string) {
    const student = await this.queryService.findOne(id, schoolId);
    this.assertScopedStudentAccess(student, schoolId);
    return {
      success: true,
      data: student,
      message: 'Student retrieved successfully',
    };
  }

  @Patch(':id')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  @ApiUpdateStudent()
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateStudentDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const existing = await this.queryService.findOne(id, schoolId);
    this.assertScopedStudentAccess(existing, schoolId);
    const student = await this.studentService.update(id, updateDto, schoolId);
    return {
      success: true,
      data: student,
      message: 'Student updated successfully',
    };
  }

  @Delete(':id')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['DELETE_STUDENTS'],
    schoolScoped: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiDeleteStudent()
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const existing = await this.queryService.findOne(id, schoolId || req.user?.schoolId);
    this.assertScopedStudentAccess(existing, schoolId || req.user?.schoolId);
    const deletedBy = req.user?.id;
    const result = await this.studentService.remove(id, deletedBy, schoolId || req.user?.schoolId);
    return {
      success: true,
      message: result.message,
    };
  }

  @Patch(':id/restore')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['DELETE_STUDENTS'],
    schoolScoped: true,
  })
  @ApiRestoreStudent()
  async restore(@Param('id', ParseUUIDPipe) id: string, @CurrentSchool() schoolId?: string) {
    if (!schoolId) throw new ForbiddenException('School scope is required');
    const student = await this.studentService.restore(id, schoolId);
    return {
      success: true,
      data: student,
      message: 'Student restored successfully',
    };
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  @Post('bulk-delete')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['DELETE_STUDENTS'],
    schoolScoped: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiBulkDeleteStudents()
  async bulkDelete(
    @Body() dto: BulkDeleteStudentsDto,
    @Request() req: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const deletedBy = req.user?.id;
    const result = await this.bulkService.bulkDelete(
      dto,
      deletedBy,
      schoolId || req.user?.schoolId,
    );
    return {
      success: true,
      data: result,
    };
  }

  @Post('bulk-update-status')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiBulkUpdateStatus()
  async bulkUpdateStatus(@Body() dto: BulkUpdateStatusDto, @CurrentSchool() schoolId?: string) {
    const result = await this.bulkService.bulkUpdateStatus(dto, schoolId);
    return {
      success: true,
      data: result,
    };
  }

  @Post('bulk-promote')
  @Auth({ roles: ['Admin', 'Superadmin'], permissions: ['UPDATE_STUDENTS'], schoolScoped: true })
  @HttpCode(HttpStatus.OK)
  @ApiBulkPromote()
  async bulkPromote(
    @Body() dto: BulkPromoteDto,
    @CurrentSchool() schoolId?: string,
    @Request() req?: any,
  ) {
    const result = await this.bulkService.bulkPromote(dto, schoolId, req?.user?.id);
    return {
      success: true,
      data: result,
    };
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  @Get('stats/dashboard')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiGetDashboardStatistics()
  async getDashboardStatistics(@CurrentSchool() schoolId?: string, @CurrentUser() user?: any) {
    const result = await this.statisticsService.getDashboardStatistics(schoolId);
    return {
      success: true,
      data: canViewStudentFinance(user?.roles || []) ? result : { ...result, financial: null, pendingActions: { ...result.pendingActions, pendingFees: null } },
      message: 'Dashboard statistics retrieved successfully',
    };
  }

  @Get(':id/stats')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiGetStudentStatistics()
  async getStudentStatistics(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    const student = await this.queryService.findOne(id, schoolId);
    this.assertScopedStudentAccess(student, schoolId);
    const result = await this.statisticsService.getStudentStatistics(id);
    return {
      success: true,
      data: canViewStudentFinance(user?.roles || []) ? result : { ...result, financial: null },
      message: 'Student statistics retrieved successfully',
    };
  }

  @Get(':id/intelligence')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiOperation({
    summary: 'Get Student 360 executive health radar, alerts, and sibling intelligence',
  })
  async getStudentIntelligence(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const student = await this.queryService.findOne(id, schoolId);
    this.assertScopedStudentAccess(student, schoolId);
    const roles: string[] = user?.roles || (user?.role ? [user.role] : []);
    const result = await this.intelligenceService.getIntelligence(
      id,
      schoolId || (student as any)?.schoolId,
      roles,
    );
    return {
      success: true,
      data: result,
      message: 'Student intelligence retrieved successfully',
    };
  }

  @Get(':id/timeline')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiOperation({ summary: 'Get Student 360 chronological multi-domain activity timeline' })
  async getStudentTimeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StudentTimelineQueryDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    const student = await this.queryService.findOne(id, schoolId);
    this.assertScopedStudentAccess(student, schoolId);
    const result = await this.intelligenceService.getTimeline(
      id,
      query,
      schoolId || (student as any)?.schoolId,
      user?.roles || [],
    );
    return {
      success: true,
      data: result,
      message: 'Student timeline retrieved successfully',
    };
  }

  @Get(':id/profile360')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiOperation({
    summary:
      'Student file from day one: identity, years, computed cards and alerts; finance/health facts are null without access',
  })
  async getStudentProfile360(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StudentProfile360QueryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const result = await this.profile360Service.getProfile360(id, schoolId as string, user, query);
    return {
      success: true,
      data: result,
      message: 'Student profile retrieved successfully',
    };
  }

  @Get(':id/timeline-v2')
  @Auth({
    roles: ['Admin', 'Manager', 'Teacher', 'Superadmin'],
    permissions: ['VIEW_STUDENTS'],
    schoolScoped: true,
  })
  @ApiOperation({
    summary:
      'Full-history student timeline with server cursor; finance/clinic domains are omitted without access',
  })
  async getStudentTimelineV2(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StudentTimelineV2QueryDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const result = await this.profile360Service.getTimelineV2(id, schoolId as string, user, query);
    return {
      success: true,
      data: result,
      message: 'Student timeline retrieved successfully',
    };
  }

  @Put(':id/health-profile')
  @Auth({
    roles: ['Admin', 'Manager', 'Nurse'],
    schoolScoped: true,
  })
  @ApiOperation({ summary: 'Create or update the permanent student health profile' })
  async upsertStudentHealthProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertStudentHealthProfileDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const result = await this.profile360Service.upsertHealthProfile(
      id,
      schoolId as string,
      user,
      dto,
    );
    return {
      success: true,
      data: result,
      message: 'Student health profile saved successfully',
    };
  }

  @Post('finance/payment-intents')
  // Compatibility route for existing web/integration consumers. New clients use
  // /students/me/finance/payment-intents owned by StudentSelfController.
  @Auth({ roles: ['STUDENT'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Create student self payment intent' })
  async createMyPaymentIntent(
    @Body() dto: CreateAudiencePaymentIntentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.createStudentPaymentIntent(
      user?.id || user?.sub,
      scopedSchoolId,
      dto,
    );
  }

  @Get('finance/payment-intents/:id')
  // Compatibility route; keep ownership checks in FeesFinanceService.
  @Auth({ roles: ['STUDENT'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get student self payment intent' })
  async getMyPaymentIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.getStudentPaymentIntent(
      user?.id || user?.sub,
      scopedSchoolId,
      intentId,
    );
  }

  @Post('finance/payment-intents/:id/confirm')
  // Compatibility route; keep ownership checks in FeesFinanceService.
  @Auth({ roles: ['STUDENT'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Confirm student self payment intent' })
  async confirmMyPaymentIntent(
    @Param('id', ParseUUIDPipe) intentId: string,
    @Body() dto: ConfirmAudiencePaymentIntentDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const scopedSchoolId = schoolId || user?.schoolId;
    if (!scopedSchoolId) throw new ForbiddenException('School scope is required');
    return this.feesFinanceService.confirmStudentPaymentIntent(
      user?.id || user?.sub,
      scopedSchoolId,
      intentId,
      dto,
    );
  }

  private assertScopedStudentAccess(student: any, schoolId?: string) {
    if (!student) throw new NotFoundException('Student not found');
    if (schoolId && student.schoolId && student.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant student access is not allowed');
    }
  }
}
