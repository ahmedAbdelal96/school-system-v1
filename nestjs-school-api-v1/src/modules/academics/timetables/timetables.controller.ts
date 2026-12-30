import {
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
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { TimetableService } from './services/timetable.service';
import { TimetableQueryService } from './services/timetable-query.service';
import { TimetableConflictService } from './services/timetable-conflict.service';
import { TimetableStatisticsService } from './services/timetable-statistics.service';
import { TimetableSubstitutionService } from './services/timetable-substitution.service';
import {
  CreateTimetableDto,
  UpdateTimetableDto,
  QueryTimetablesDto,
  CheckConflictsDto,
  BulkCreateTimetableDto,
  SubstituteTeacherDto,
  CloneTimetableDto,
  CreateSubstitutionDto,
  CancelSubstitutionDto,
  RevertSubstitutionDto,
  QuerySubstitutionsDto,
  SubstitutionCandidatesQueryDto,
} from './dto';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';

@ApiTags('Timetables')
@ApiBearerAuth('JWT-auth')
@Controller('timetables')
export class TimetablesController {
  constructor(
    private readonly timetableService: TimetableService,
    private readonly queryService: TimetableQueryService,
    private readonly conflictService: TimetableConflictService,
    private readonly statisticsService: TimetableStatisticsService,
    private readonly substitutionService: TimetableSubstitutionService,
  ) {}

  private resolveSchoolScope(requestSchoolId?: string, payloadSchoolId?: string): string {
    if (requestSchoolId && payloadSchoolId && requestSchoolId !== payloadSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    if (!requestSchoolId && !payloadSchoolId) {
      throw new ForbiddenException('School context is required');
    }

    return requestSchoolId ?? payloadSchoolId!;
  }

  // =========================================================================
  // CRUD
  // =========================================================================

  @Post()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Create timetable entry' })
  @ApiResponse({ status: 201, description: 'Created' })
  @ApiResponse({ status: 409, description: 'Conflict detected' })
  async create(@Body() dto: CreateTimetableDto, @CurrentSchool() schoolId?: string) {
    return this.timetableService.create({
      ...dto,
      schoolId: this.resolveSchoolScope(schoolId, dto.schoolId),
    });
  }

  @Post('bulk')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Bulk create timetable entries (max 100)' })
  @ApiResponse({ status: 201, description: 'Bulk creation result' })
  async bulkCreate(@Body() dto: BulkCreateTimetableDto, @CurrentSchool() schoolId?: string) {
    return this.timetableService.bulkCreate({
      ...dto,
      schoolId: this.resolveSchoolScope(schoolId, dto.schoolId),
    });
  }

  @Post('check-conflicts')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check for timetable conflicts' })
  async checkConflicts(@Body() dto: CheckConflictsDto, @CurrentSchool() schoolId?: string) {
    return this.conflictService.checkConflicts({
      ...dto,
      schoolId: this.resolveSchoolScope(schoolId, dto.schoolId),
    });
  }

  @Post('clone')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Clone timetable from one academic year to another' })
  async cloneTimetable(@Body() dto: CloneTimetableDto, @CurrentSchool() schoolId?: string) {
    const effectiveSchoolId = this.resolveSchoolScope(schoolId, dto.schoolId);
    return this.timetableService.cloneTimetable(
      effectiveSchoolId,
      dto.sourceAcademicYearId,
      dto.targetAcademicYearId,
    );
  }

  // =========================================================================
  // WEEKLY TIMETABLE VIEWS (high-traffic, heavily cached)
  // =========================================================================

  @Get('class/:classId/week')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'] })
  @ApiOperation({ summary: 'Get class weekly timetable' })
  @ApiParam({ name: 'classId', type: 'string' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'termId', required: false, type: String })
  async getClassWeeklyTimetable(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string | null,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.queryService.getClassWeeklyTimetable(classId, academicYearId, termId, {
      id: user.sub,
      schoolId: schoolId ?? user.schoolId,
      roles: user.roles,
    });
  }

  @Get('teacher/:teacherId/week')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'] })
  @ApiOperation({ summary: 'Get teacher weekly timetable' })
  @ApiParam({ name: 'teacherId', type: 'string' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'termId', required: false, type: String })
  async getTeacherWeeklyTimetable(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.queryService.getTeacherWeeklyTimetable(teacherId, academicYearId, termId);
  }

  @Get('room/:location')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get room timetable' })
  @ApiParam({ name: 'location', type: 'string' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'termId', required: false, type: String })
  async getRoomTimetable(
    @CurrentSchool() schoolId: string,
    @Param('location') location: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.queryService.getRoomTimetable(schoolId, location, academicYearId, termId);
  }

  @Get('school/full')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get full school timetable' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  @ApiQuery({ name: 'termId', required: false, type: String })
  async getSchoolTimetable(
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.queryService.getSchoolTimetable(schoolId, academicYearId, termId);
  }

  // =========================================================================
  // FREE SLOTS
  // =========================================================================

  @Get('free-slots/teacher/:teacherId')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'] })
  @ApiOperation({ summary: 'Get free time slots for a teacher' })
  @ApiParam({ name: 'teacherId', type: 'string' })
  @ApiQuery({ name: 'dayOfWeek', required: true, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getTeacherFreeSlots(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Query('dayOfWeek') dayOfWeek: string,
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.conflictService.findTeacherFreeSlots(
      teacherId,
      dayOfWeek,
      schoolId,
      academicYearId,
    );
  }

  @Get('free-slots/room')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get free time slots for a room' })
  @ApiQuery({ name: 'location', required: true, type: String })
  @ApiQuery({ name: 'dayOfWeek', required: true, type: String })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getRoomFreeSlots(
    @Query('location') location: string,
    @Query('dayOfWeek') dayOfWeek: string,
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.conflictService.findRoomFreeSlots(location, dayOfWeek, schoolId, academicYearId);
  }

  // =========================================================================
  // SUBSTITUTION (dated layer over the weekly timetable)
  // =========================================================================


  @Get('me/current-lesson')
  @Auth({ roles: ['Teacher', 'Admin', 'Superadmin', 'ITSupport'] })
  @ApiOperation({
    summary:
      "The signed-in teacher's lesson now/next/previous today, including dated substitution covers",
  })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'YYYY-MM-DD (client local)' })
  @ApiQuery({ name: 'time', required: false, type: String, description: 'HH:mm (client local)' })
  async getMyCurrentLesson(
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
    @Query('date') date?: string,
    @Query('time') time?: string,
  ) {
    return this.substitutionService.getMyLessonContext(
      this.resolveSchoolScope(schoolId),
      user.sub,
      date,
      time,
    );
  }

  @Get('substitutions')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({
    summary: 'List dated substitutions overlapping a day/range (defaults to today)',
  })
  async getSubstitutions(
    @CurrentSchool() schoolId: string,
    @Query() query: QuerySubstitutionsDto,
  ) {
    return this.substitutionService.listSubstitutions(
      this.resolveSchoolScope(schoolId),
      query,
    );
  }

  @Get(':id/substitution-candidates')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({
    summary: 'Available substitute candidates for a session on a date, ranked',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiQuery({ name: 'date', required: true, type: String, description: 'YYYY-MM-DD' })
  async getSubstitutionCandidates(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId: string,
    @Query() query: SubstitutionCandidatesQueryDto,
  ) {
    return this.substitutionService.getCandidates(
      this.resolveSchoolScope(schoolId),
      id,
      query.date,
    );
  }

  @Post(':id/substitutions')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({
    summary: 'Create a dated substitution (day or range) without mutating the weekly entry',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiResponse({ status: 201, description: 'Substitution created' })
  @ApiResponse({ status: 409, description: 'Overlapping cover or substitute conflict' })
  async createSubstitution(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSubstitutionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.substitutionService.createSubstitution(
      this.resolveSchoolScope(schoolId),
      id,
      dto,
      user?.sub,
    );
  }

  @Post('substitutions/:substitutionId/cancel')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel (revert) one dated substitution' })
  @ApiParam({ name: 'substitutionId', type: 'string' })
  async cancelSubstitution(
    @Param('substitutionId', ParseUUIDPipe) substitutionId: string,
    @Body() dto: CancelSubstitutionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.substitutionService.cancelSubstitution(
      this.resolveSchoolScope(schoolId),
      substitutionId,
      dto ?? {},
      user?.sub,
    );
  }

  @Post(':id/substitute')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Legacy alias: assign a substitute for a date/range (dated layer)',
  })
  @ApiParam({ name: 'id', type: 'string' })
  async substituteTeacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubstituteTeacherDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.timetableService.substituteTeacher(
      this.resolveSchoolScope(schoolId),
      id,
      dto,
      user?.sub,
    );
  }

  @Post(':id/revert-substitution')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Legacy alias: cancel active dated covers of a weekly entry',
  })
  @ApiParam({ name: 'id', type: 'string' })
  async revertSubstitution(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevertSubstitutionDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: AuthUserContext,
  ) {
    return this.timetableService.revertSubstitution(
      this.resolveSchoolScope(schoolId),
      id,
      dto ?? {},
      user?.sub,
    );
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  @Get('stats/overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get timetable overview statistics' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getOverviewStats(
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.statisticsService.getOverviewStats(schoolId, academicYearId);
  }

  @Get('stats/teacher-workload')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get teacher workload distribution' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getTeacherWorkload(
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.statisticsService.getTeacherWorkload(schoolId, academicYearId);
  }

  @Get('stats/room-utilization')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Get room utilization statistics' })
  @ApiQuery({ name: 'academicYearId', required: false, type: String })
  async getRoomUtilization(
    @CurrentSchool() schoolId: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.statisticsService.getRoomUtilization(schoolId, academicYearId);
  }

  // =========================================================================
  // SINGLE ENTRY + DELETE (must be LAST - :id param catch-all)
  // =========================================================================

  @Get(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'] })
  @ApiOperation({ summary: 'Get timetable entry by ID' })
  @ApiParam({ name: 'id', type: 'string' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.queryService.findOne(id);
  }

  @Patch(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @ApiOperation({ summary: 'Update timetable entry' })
  @ApiParam({ name: 'id', type: 'string' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTimetableDto,
    @CurrentSchool() schoolId?: string,
  ) {
    const payloadSchoolId = (dto as any).schoolId as string | undefined;
    if (payloadSchoolId !== undefined || schoolId !== undefined) {
      return this.timetableService.update(id, {
        ...dto,
        schoolId: this.resolveSchoolScope(schoolId, payloadSchoolId),
      } as UpdateTimetableDto);
    }

    return this.timetableService.update(id, dto);
  }

  @Delete(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete timetable entry' })
  @ApiParam({ name: 'id', type: 'string' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.timetableService.remove(id);
  }

  @Delete('class/:classId/clear')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear all timetable entries for a class' })
  @ApiParam({ name: 'classId', type: 'string' })
  async clearClassTimetable(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return this.timetableService.clearClassTimetable(classId, schoolId);
  }
}
