import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import {
  CreateGradeDto,
  UpdateGradeDto,
  QueryGradesDto,
  BulkGradesDto,
  GradeAggregationDto,
  TeacherBulkGradesDto,
  TeacherCreateGradeDto,
  TeacherUpdateGradeDto,
} from './dto';
import { GradeService } from './services/grade.service';
import { GradeQueryService } from './services/grade-query.service';
import { GradeStatisticsService } from './services/grade-statistics.service';
import { GradeBulkService } from './services/grade-bulk.service';
import { GradeValidationService } from './services/grade-validation.service';
import {
  ApiCreateGrade,
  ApiGetGrades,
  ApiGetGrade,
  ApiUpdateGrade,
  ApiDeleteGrade,
  ApiRestoreGrade,
  ApiApproveGrade,
  ApiRejectGrade,
  ApiLockGrade,
  ApiUnlockGrade,
  ApiBulkCreateGrades,
  ApiBulkDeleteGrades,
  ApiGetStudentGrades,
  ApiGetClassGrades,
  ApiGetStudentAggregation,
  ApiGetClassAggregation,
  ApiGetGradeStatistics,
  ApiGenerateTranscript,
} from './decorators/grade-swagger.decorator';

/**
 * ============================================================================
 * GRADES CONTROLLER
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
 * ✅ Routing only (<200 lines vs 255+ lines)
 * ✅ Clean separation of concerns
 * ✅ Easy to test
 * ✅ Swagger docs centralized in decorators
 * ✅ Service layer handles all logic
 *
 * **Architecture**:
 * - GradeService → CRUD operations (Create, Update, Delete, Restore, Approve, Reject, Lock, Unlock)
 * - GradeQueryService → Read operations (Find, Search, List, Filter)
 * - GradeStatisticsService → Aggregations and analytics (Student/Class stats, Transcripts)
 * - GradeBulkService → Bulk operations (Bulk create, delete, approve, lock)
 *
 * **Authorization**:
 * - All endpoints require authentication
 * - Admin/Manager/Superadmin roles
 * - School-level access control
 *
 * ============================================================================
 */

@ApiTags('Grades')
@ApiBearerAuth()
@Controller('grades')
export class GradesController {
  constructor(
    private readonly gradeService: GradeService,
    private readonly queryService: GradeQueryService,
    private readonly statisticsService: GradeStatisticsService,
    private readonly bulkService: GradeBulkService,
    private readonly validationService: GradeValidationService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  @Post()
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiCreateGrade()
  async create(@Body() createDto: CreateGradeDto, @Request() req: any) {
    const currentUserId = req.user?.id;
    const gradeEntity = await this.gradeService.create(createDto, currentUserId);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade created successfully',
    };
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
  })
  @ApiGetGrades()
  async findAll(@Query() query: QueryGradesDto, @CurrentSchool() schoolId?: string) {
    const result = await this.queryService.findAll(query, schoolId || undefined);
    return {
      success: true,
      data: result.data,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      message: 'Grades retrieved successfully',
    };
  }

  @Get('statistics')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
  })
  @ApiGetGradeStatistics()
  async getStatistics(
    @Query() aggregationDto: GradeAggregationDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const statistics = await this.statisticsService.getStatistics({
      academicYearId: aggregationDto.academicYearId,
      classId: aggregationDto.classId,
      subjectId: aggregationDto.subjectId,
      schoolId: schoolId || undefined,
    });
    return {
      success: true,
      data: statistics,
      message: 'Grade statistics retrieved successfully',
    };
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGetGrade()
  async findOne(@Param('id') id: string, @CurrentSchool() schoolId?: string) {
    const gradeEntity = await this.queryService.findOne(id, schoolId || undefined);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade retrieved successfully',
    };
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiUpdateGrade()
  async update(@Param('id') id: string, @Body() updateDto: UpdateGradeDto) {
    const gradeEntity = await this.gradeService.update(id, updateDto);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade updated successfully',
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiDeleteGrade()
  async remove(@Param('id') id: string, @Request() req: any) {
    const deletedBy = req.user?.id;
    await this.gradeService.remove(id, deletedBy);
    return {
      success: true,
      message: 'Grade deleted successfully',
    };
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiRestoreGrade()
  async restore(@Param('id') id: string) {
    const gradeEntity = await this.gradeService.restore(id);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade restored successfully',
    };
  }

  // =========================================================================
  // BULK WORKFLOW OPERATIONS (declared before ':id/...' routes)
  // Approve/publish/lock are management decisions: Superadmin/Admin/Manager.
  // =========================================================================

  @Post('bulk/approve')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  async bulkApprove(@Body('gradeIds') gradeIds: string[], @Request() req: any) {
    const result = await this.bulkService.bulkApprove(gradeIds ?? [], req.user?.id);
    return {
      success: true,
      data: result,
      message: `${result.approved} grades approved successfully`,
    };
  }

  @Post('bulk/publish')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  async bulkPublish(@Body('gradeIds') gradeIds: string[], @Request() req: any) {
    const result = await this.bulkService.bulkPublish(gradeIds ?? [], req.user?.id);
    return {
      success: true,
      data: result,
      message: `${result.published} grades published successfully`,
    };
  }

  @Post('bulk/lock')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  async bulkLock(@Body('gradeIds') gradeIds: string[], @Request() req: any) {
    const result = await this.bulkService.bulkLock(gradeIds ?? [], req.user?.id);
    return {
      success: true,
      data: result,
      message: `${result.locked} grades locked successfully`,
    };
  }

  // =========================================================================
  // APPROVAL OPERATIONS
  // =========================================================================

  @Post(':id/approve')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiApproveGrade()
  async approve(@Param('id') id: string, @Request() req: any) {
    const approvedBy = req.user?.id;
    const gradeEntity = await this.gradeService.approve(id, approvedBy);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade approved successfully',
    };
  }

  @Post(':id/reject')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiRejectGrade()
  async reject(
    @Param('id') id: string,
    @Body('rejectionReason') rejectionReason: string,
    @Request() req: any,
  ) {
    const rejectedBy = req.user?.id;
    const gradeEntity = await this.gradeService.reject(id, rejectedBy, rejectionReason);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade rejected successfully',
    };
  }

  /**
   * Publish an approved grade. This is the family-visibility gate:
   * before publish the parent/student see nothing and get no notification;
   * on publish the grade appears and exactly one notification is sent.
   */
  @Post(':id/publish')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  async publish(@Param('id') id: string, @Request() req: any) {
    const gradeEntity = await this.gradeService.publish(id, req.user?.id);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade published successfully',
    };
  }

  /**
   * Submit a draft/rejected grade for approval. Teachers may submit only
   * their own grades; management roles may submit any grade in scope.
   */
  @Post(':id/submit')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager', 'Teacher'],
    requireSchoolAccess: true,
  })
  async submit(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
    @Request() req?: any,
  ) {
    const roles: string[] = req?.user?.roles ?? (req?.user?.role ? [req.user.role] : []);
    if (roles.includes('Teacher') && !roles.some((r) => ['Superadmin', 'Admin', 'Manager'].includes(r))) {
      await this.validationService.validateTeacherGradeOwnership(
        userId,
        id,
        schoolId || undefined,
      );
    }
    const gradeEntity = await this.gradeService.submit(id, userId);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade submitted for approval successfully',
    };
  }

  // =========================================================================
  // LOCK OPERATIONS
  // =========================================================================

  @Post(':id/lock')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiLockGrade()
  async lock(@Param('id') id: string, @Request() req: any) {
    const lockedBy = req.user?.id;
    const gradeEntity = await this.gradeService.lock(id, lockedBy);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade locked successfully',
    };
  }

  @Post(':id/unlock')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiUnlockGrade()
  async unlock(@Param('id') id: string) {
    const gradeEntity = await this.gradeService.unlock(id);
    return {
      success: true,
      data: gradeEntity,
      message: 'Grade unlocked successfully',
    };
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  @Post('bulk')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiBulkCreateGrades()
  async bulkCreate(@Body() bulkDto: BulkGradesDto, @Request() req: any) {
    const currentUserId = req.user?.id;
    const result = await this.bulkService.bulkCreate(bulkDto.grades, currentUserId);
    return {
      success: true,
      data: result,
      message: `${result.created} grades created successfully`,
    };
  }

  @Delete('bulk')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiBulkDeleteGrades()
  async bulkDelete(@Body('gradeIds') gradeIds: string[], @Request() req: any) {
    const deletedBy = req.user?.id;
    const count = await this.bulkService.bulkDelete(gradeIds, deletedBy);
    return {
      success: true,
      message: `${count} grades deleted successfully`,
    };
  }

  // =========================================================================
  // QUERY OPERATIONS (By Filters)
  // =========================================================================

  @Get('student/:studentId')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGetStudentGrades()
  async findByStudent(
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId?: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const grades = await this.queryService.findByStudent(
      studentId,
      academicYearId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: grades,
      message: 'Student grades retrieved successfully',
    };
  }

  @Get('class/:classId')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGetClassGrades()
  async findByClass(
    @Param('classId') classId: string,
    @Query('subjectId') subjectId?: string,
    @Query('academicYearId') academicYearId?: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const grades = await this.queryService.findByClass(
      classId,
      subjectId,
      academicYearId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: grades,
      message: 'Class grades retrieved successfully',
    };
  }

  // =========================================================================
  // AGGREGATION OPERATIONS
  // =========================================================================

  @Get('student/:studentId/aggregation')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGetStudentAggregation()
  async getStudentAggregation(
    @Param('studentId') studentId: string,
    @Query() aggregationDto: GradeAggregationDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const aggregation = await this.statisticsService.getStudentAggregation(
      studentId,
      aggregationDto.academicYearId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: aggregation,
      message: 'Student aggregation retrieved successfully',
    };
  }

  @Get('class/:classId/aggregation')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGetClassAggregation()
  async getClassAggregation(
    @Param('classId') classId: string,
    @Query() aggregationDto: GradeAggregationDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const aggregation = await this.statisticsService.getClassAggregation(
      classId,
      aggregationDto.subjectId,
      aggregationDto.academicYearId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: aggregation,
      message: 'Class aggregation retrieved successfully',
    };
  }

  // =========================================================================
  // TRANSCRIPT OPERATIONS
  // =========================================================================

  @Get('student/:studentId/transcript')
  @Auth({
    roles: ['Superadmin', 'Admin', 'Manager'],
    requireSchoolAccess: true,
  })
  @ApiGenerateTranscript()
  async generateTranscript(
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId?: string,
    @CurrentSchool() schoolId?: string,
  ) {
    if (!academicYearId) {
      throw new BadRequestException('Academic Year ID is required for transcript generation');
    }
    const transcript = await this.statisticsService.generateTranscript(
      studentId,
      academicYearId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: transcript,
      message: 'Transcript generated successfully',
    };
  }

  // =========================================================================
  // TEACHER-SCOPED OPERATIONS
  // =========================================================================

  @Get('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async findTeacherGrades(
    @Query() query: QueryGradesDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const result = await this.queryService.findTeacherGrades(
      query,
      teacherUserId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: result.data,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      message: 'Teacher grades retrieved successfully',
    };
  }

  @Get('teacher/me/statistics')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async getTeacherStatistics(
    @Query() query: QueryGradesDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const statistics = await this.queryService.getTeacherStatistics(
      {
        classId: query.classId,
        subjectId: query.subjectId,
        academicYearId: query.academicYearId,
        search: query.search,
        gradeType: query.gradeType,
        status: query.status,
        isLocked: query.isLocked,
      },
      teacherUserId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: statistics,
      message: 'Teacher grade statistics retrieved successfully',
    };
  }

  @Get('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async findTeacherGrade(
    @Param('id') id: string,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const gradeEntity = await this.queryService.findTeacherGradeById(
      id,
      teacherUserId,
      schoolId || undefined,
    );
    return {
      success: true,
      data: gradeEntity,
      message: 'Teacher grade retrieved successfully',
    };
  }

  @Post('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async createTeacherGrade(
    @Body() createDto: TeacherCreateGradeDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const { teacherId: _ignoredTeacherId, ...safeCreateDto } = createDto as any;

    await this.validationService.validateTeacherGradeCreateScope(
      teacherUserId,
      safeCreateDto as any,
      schoolId || undefined,
    );

    const gradeEntity = await this.gradeService.create(
      {
        ...(safeCreateDto as any),
        teacherId: teacherUserId,
      },
      teacherUserId,
    );
    return {
      success: true,
      data: gradeEntity,
      message: 'Teacher grade created successfully',
    };
  }

  @Post('teacher/me/bulk')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async bulkCreateTeacherGrades(
    @Body() bulkDto: TeacherBulkGradesDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    await Promise.all(
      bulkDto.grades.map((grade) =>
        this.validationService.validateTeacherGradeCreateScope(
          teacherUserId,
          grade as any,
          schoolId || undefined,
        ),
      ),
    );

    const result = await this.bulkService.bulkCreate(
      bulkDto.grades.map((grade) => ({
        ...(grade as any),
        teacherId: teacherUserId,
      })),
      teacherUserId,
    );

    return {
      success: true,
      data: result,
      message: `${result.created} grades created successfully`,
    };
  }

  @Patch('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  async updateTeacherGrade(
    @Param('id') id: string,
    @Body() updateDto: TeacherUpdateGradeDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const { teacherId: _ignoredTeacherId, ...safeUpdateDto } = updateDto as any;

    await this.validationService.validateTeacherGradeOwnership(
      teacherUserId,
      id,
      schoolId || undefined,
    );

    const gradeEntity = await this.gradeService.update(id, safeUpdateDto as UpdateGradeDto);
    return {
      success: true,
      data: gradeEntity,
      message: 'Teacher grade updated successfully',
    };
  }
}
