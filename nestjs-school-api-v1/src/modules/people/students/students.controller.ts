import {
  ForbiddenException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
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
import { UpdateStudentDto, QueryStudentsDto } from './dto';
import { StudentTimelineQueryDto } from './dto/student-statistics.dto';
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
  @ApiGetStudent()
  async findOne(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    const student = await this.queryService.findOne(id);
    this.assertScopedStudentAccess(student, schoolId);
    return {
      success: true,
      data: student,
      message: 'Student retrieved successfully',
    };
  }

  @Patch(':id')
  @ApiUpdateStudent()
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateStudentDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const existing = await this.queryService.findOne(id);
    this.assertScopedStudentAccess(existing, schoolId);
    const student = await this.studentService.update(id, updateDto);
    return {
      success: true,
      data: student,
      message: 'Student updated successfully',
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteStudent()
  async remove(@Param('id') id: string, @Request() req: any, @CurrentSchool() schoolId?: string) {
    const existing = await this.queryService.findOne(id);
    this.assertScopedStudentAccess(existing, schoolId || req.user?.schoolId);
    const deletedBy = req.user?.id;
    const result = await this.studentService.remove(id, deletedBy);
    return {
      success: true,
      message: result.message,
    };
  }

  @Patch(':id/restore')
  @ApiRestoreStudent()
  async restore(@Param('id') id: string) {
    const student = await this.studentService.restore(id);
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
  @HttpCode(HttpStatus.OK)
  @ApiBulkDeleteStudents()
  async bulkDelete(@Body() dto: BulkDeleteStudentsDto, @Request() req: any) {
    const deletedBy = req.user?.id;
    const result = await this.bulkService.bulkDelete(dto, deletedBy);
    return {
      success: true,
      data: result,
    };
  }

  @Post('bulk-update-status')
  @HttpCode(HttpStatus.OK)
  @ApiBulkUpdateStatus()
  async bulkUpdateStatus(@Body() dto: BulkUpdateStatusDto) {
    const result = await this.bulkService.bulkUpdateStatus(dto);
    return {
      success: true,
      data: result,
    };
  }

  @Post('bulk-promote')
  @HttpCode(HttpStatus.OK)
  @ApiBulkPromote()
  async bulkPromote(@Body() dto: BulkPromoteDto) {
    const result = await this.bulkService.bulkPromote(dto);
    return {
      success: true,
      data: result,
    };
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  @Get('stats/dashboard')
  @ApiGetDashboardStatistics()
  async getDashboardStatistics(@CurrentSchool() schoolId?: string) {
    const result = await this.statisticsService.getDashboardStatistics(schoolId);
    return {
      success: true,
      data: result,
      message: 'Dashboard statistics retrieved successfully',
    };
  }

  @Get(':id/stats')
  @ApiGetStudentStatistics()
  async getStudentStatistics(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    const student = await this.queryService.findOne(id);
    this.assertScopedStudentAccess(student, schoolId);
    const result = await this.statisticsService.getStudentStatistics(id);
    return {
      success: true,
      data: result,
      message: 'Student statistics retrieved successfully',
    };
  }

  @Get(':id/intelligence')
  @ApiOperation({ summary: 'Get Student 360 executive health radar, alerts, and sibling intelligence' })
  async getStudentIntelligence(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ) {
    const student = await this.queryService.findOne(id);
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
  @ApiOperation({ summary: 'Get Student 360 chronological multi-domain activity timeline' })
  async getStudentTimeline(
    @Param('id') id: string,
    @Query() query: StudentTimelineQueryDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const student = await this.queryService.findOne(id);
    this.assertScopedStudentAccess(student, schoolId);
    const result = await this.intelligenceService.getTimeline(
      id,
      query,
      schoolId || (student as any)?.schoolId,
    );
    return {
      success: true,
      data: result,
      message: 'Student timeline retrieved successfully',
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
    if (!student) return;
    if (schoolId && student.schoolId && student.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant student access is not allowed');
    }
  }
}
