import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import {
  BulkCreateActivityAttendanceDto,
  CreateActivityAttendanceDto,
  MarkActivityAttendanceDto,
  QueryActivityAttendanceDto,
  UpdateActivityAttendanceDto,
} from './dto';
import {
  ActivityAttendanceEntity,
  ActivityAttendanceListResponse,
  ActivityAttendanceStatsEntity,
  BulkMarkResultEntity,
  StudentActivitySummaryEntity,
} from './entities';
import { ActivityAttendanceService } from './services/activity-attendance.service';
import { ActivityAttendanceQueryService } from './services/activity-attendance-query.service';
import { ActivityAttendanceBulkService } from './services/activity-attendance-bulk.service';

@ApiTags('Activity Attendance')
@Controller('activity-attendance')
export class ActivityAttendanceController {
  constructor(
    private readonly activityAttendanceService: ActivityAttendanceService,
    private readonly queryService: ActivityAttendanceQueryService,
    private readonly bulkService: ActivityAttendanceBulkService,
  ) {}

  // =========================================================================
  // CREATE OPERATIONS
  // =========================================================================

  /**
   * Record attendance for a single student in an activity
   */
  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Record attendance for a single student in an activity' })
  @ApiResponse({
    status: 201,
    type: ActivityAttendanceEntity,
    description: 'Attendance recorded successfully',
  })
  @ApiResponse({ status: 404, description: 'Activity or student not found' })
  @ApiResponse({ status: 400, description: 'Student not registered for activity' })
  async create(
    @Body() createActivityAttendanceDto: CreateActivityAttendanceDto,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceEntity> {
    return this.activityAttendanceService.create(createActivityAttendanceDto, user);
  }

  /**
   * Bulk record attendance for multiple students in an activity
   */
  @Post('bulk')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Bulk record attendance for multiple students in an activity' })
  @ApiResponse({
    status: 201,
    type: BulkMarkResultEntity,
    description: 'Bulk attendance recorded successfully',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  async createBulk(
    @Body() bulkCreateDto: BulkCreateActivityAttendanceDto,
    @CurrentUser() user: any,
  ): Promise<BulkMarkResultEntity> {
    return this.bulkService.createBulk(bulkCreateDto, user);
  }

  /**
   * Mark attendance for an entire activity session
   */
  @Post('mark-session')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Mark attendance for an entire activity session' })
  @ApiResponse({
    status: 201,
    type: BulkMarkResultEntity,
    description: 'Session attendance marked successfully',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  async markActivityAttendance(
    @Body() markDto: MarkActivityAttendanceDto,
    @CurrentUser() user: any,
  ): Promise<BulkMarkResultEntity> {
    return this.bulkService.markActivityAttendance(markDto, user);
  }

  // =========================================================================
  // READ OPERATIONS
  // =========================================================================

  /**
   * Get all activity attendance records with filtering and pagination
   */
  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all activity attendance records with filtering and pagination' })
  @ApiResponse({
    status: 200,
    type: ActivityAttendanceListResponse,
    description: 'Attendance records retrieved successfully',
  })
  async findAll(
    @Query() query: QueryActivityAttendanceDto,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceListResponse> {
    return this.queryService.findAll(query, user);
  }

  /**
   * Get a single activity attendance record by ID
   */
  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a single activity attendance record by ID' })
  @ApiResponse({
    status: 200,
    type: ActivityAttendanceEntity,
    description: 'Attendance record retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Attendance record not found' })
  @ApiParam({ name: 'id', description: 'Attendance record ID' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceEntity> {
    return this.queryService.findOne(id, user);
  }

  /**
   * Get attendance records for a specific activity session
   */
  @Get('session/:activityId/:date')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get attendance records for a specific activity session' })
  @ApiResponse({
    status: 200,
    type: [ActivityAttendanceEntity],
    description: 'Session attendance records retrieved successfully',
  })
  @ApiParam({ name: 'activityId', description: 'Activity ID' })
  @ApiParam({ name: 'date', description: 'Session date (YYYY-MM-DD)' })
  async getActivitySessionAttendance(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Param('date') date: string,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceEntity[]> {
    return this.queryService.getActivitySessionAttendance(activityId, date, user);
  }

  /**
   * Get attendance statistics for a specific activity
   */
  @Get('stats/activity/:activityId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get attendance statistics for a specific activity' })
  @ApiResponse({
    status: 200,
    type: ActivityAttendanceStatsEntity,
    description: 'Activity attendance statistics retrieved successfully',
  })
  @ApiParam({ name: 'activityId', description: 'Activity ID' })
  async getActivityStats(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceStatsEntity> {
    return this.queryService.getActivityStats(activityId, user);
  }

  /**
   * Get student activity attendance summary
   */
  @Get('student/:studentId/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get student activity attendance summary' })
  @ApiResponse({
    status: 200,
    type: StudentActivitySummaryEntity,
    description: 'Student activity attendance summary retrieved successfully',
  })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  async getStudentActivitySummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser() user: any,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ): Promise<StudentActivitySummaryEntity> {
    const fromDate = dateFrom ? new Date(dateFrom) : undefined;
    const toDate = dateTo ? new Date(dateTo) : undefined;
    return this.queryService.getStudentActivitySummary(studentId, user, fromDate, toDate);
  }

  // =========================================================================
  // UPDATE OPERATIONS
  // =========================================================================

  /**
   * Update an activity attendance record
   */
  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update an activity attendance record' })
  @ApiResponse({
    status: 200,
    type: ActivityAttendanceEntity,
    description: 'Attendance record updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Attendance record not found' })
  @ApiParam({ name: 'id', description: 'Attendance record ID' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateActivityAttendanceDto: UpdateActivityAttendanceDto,
    @CurrentUser() user: any,
  ): Promise<ActivityAttendanceEntity> {
    return this.activityAttendanceService.update(id, updateActivityAttendanceDto, user);
  }

  // =========================================================================
  // DELETE OPERATIONS
  // =========================================================================

  /**
   * Delete an activity attendance record
   */
  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete an activity attendance record' })
  @ApiResponse({
    status: 200,
    description: 'Attendance record deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Attendance record not found' })
  @ApiParam({ name: 'id', description: 'Attendance record ID' })
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: any): Promise<void> {
    return this.activityAttendanceService.remove(id, user);
  }
}
