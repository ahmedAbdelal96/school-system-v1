import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import {
  ActivityService,
  ActivityQueryService,
  ActivityEnrollmentService,
  ActivityStatisticsService,
} from './services';
import {
  CreateActivityDto,
  UpdateActivityDto,
  QueryActivitiesDto,
  CreateActivitySupervisorDto,
  CreateActivityRegistrationDto,
  CreateActivitySessionAttendanceDto,
  CreateActivityFeedbackDto,
  QueryActivityRegistrationsDto,
  QueryActivityAttendanceDto,
  QueryActivityFeedbackDto,
} from './dto';
import {
  ActivityEntity,
  ActivitySupervisorEntity,
  ActivityRegistrationEntity,
  ActivitySessionAttendanceEntity,
  ActivityFeedbackEntity,
  PaginatedActivitiesResponse,
  PaginatedActivityRegistrationsResponse,
  PaginatedActivityAttendanceResponse,
  PaginatedActivityFeedbackResponse,
  ActivityStatsEntity,
} from './entities';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';

@ApiTags('Activities (الأنشطة)')
@Controller('activities')
@ApiBearerAuth()
export class ActivitiesController {
  constructor(
    private readonly activityService: ActivityService,
    private readonly queryService: ActivityQueryService,
    private readonly enrollmentService: ActivityEnrollmentService,
    private readonly statisticsService: ActivityStatisticsService,
  ) {}

  // ===============================
  // CRUD OPERATIONS
  // ===============================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create New Activity',
    description: 'Add a new non-curricular activity to the school',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Activity created successfully',
    type: ActivityEntity,
  })
  async createActivity(
    @Body() createDto: CreateActivityDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivityEntity> {
    return this.activityService.create(createDto, schoolId);
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Search Activities',
    description: 'Get activities with search and filtering capabilities',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Activities retrieved successfully',
    type: PaginatedActivitiesResponse,
  })
  async findActivities(
    @Query() query: QueryActivitiesDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivitiesResponse> {
    return this.queryService.findActivities(query, schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Activity Details',
    description: 'Get details of a specific activity with supervisors and participants',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Activity retrieved successfully',
    type: ActivityEntity,
  })
  async findActivityById(
    @Param('id') activityId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivityEntity> {
    return this.queryService.findActivityById(activityId, schoolId, true);
  }

  @Put(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update Activity',
    description: 'Update the data of an existing activity',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Activity updated successfully',
    type: ActivityEntity,
  })
  async updateActivity(
    @Param('id') activityId: string,
    @Body() updateDto: UpdateActivityDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivityEntity> {
    return this.activityService.update(activityId, updateDto, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete Activity',
    description: 'Delete an activity from the system',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Activity deleted successfully',
  })
  async deleteActivity(
    @Param('id') activityId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<void> {
    await this.activityService.remove(activityId, schoolId);
  }

  // ===============================
  // SUPERVISOR MANAGEMENT
  // ===============================

  @Post(':id/supervisors')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Add Supervisor to Activity',
    description: 'Assign a teacher as a supervisor to an activity',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Supervisor added successfully',
    type: ActivitySupervisorEntity,
  })
  async addSupervisor(
    @Param('id') activityId: string,
    @Body() supervisorDto: CreateActivitySupervisorDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivitySupervisorEntity> {
    return this.enrollmentService.addSupervisor(activityId, supervisorDto, schoolId);
  }

  @Delete(':id/supervisors/:teacherId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove Supervisor from Activity',
    description: 'Remove a teacher from the list of supervisors of an activity',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Supervisor removed successfully',
  })
  async removeSupervisor(
    @Param('id') activityId: string,
    @Param('teacherId') teacherId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<void> {
    await this.enrollmentService.removeSupervisor(activityId, teacherId, schoolId);
  }

  // ===============================
  // STUDENT REGISTRATION
  // ===============================

  @Post(':id/registrations')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Register Student to Activity',
    description: 'Register a student to a non-curricular activity',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Student registered to activity successfully',
    type: ActivityRegistrationEntity,
  })
  async registerStudent(
    @Param('id') activityId: string,
    @Body() registrationDto: CreateActivityRegistrationDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivityRegistrationEntity> {
    return this.enrollmentService.registerStudent(activityId, registrationDto, schoolId);
  }

  @Delete(':id/registrations/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Unregister Student from Activity',
    description: 'Unregister a student from a non-curricular activity',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Student unregistered from activity successfully',
  })
  async unregisterStudent(
    @Param('id') activityId: string,
    @Param('studentId') studentId: string,
    @CurrentSchool() schoolId: string,
  ): Promise<void> {
    await this.enrollmentService.unregisterStudent(activityId, studentId, schoolId);
  }

  // ===============================
  // ATTENDANCE MANAGEMENT
  // ===============================

  @Post(':id/attendance')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Mark Attendance for Student',
    description: 'Mark attendance for a student in an activity',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Attendance marked successfully',
    type: ActivitySessionAttendanceEntity,
  })
  async markAttendance(
    @Param('id') activityId: string,
    @Body() attendanceDto: CreateActivitySessionAttendanceDto,
    @CurrentSchool() schoolId: string,
  ): Promise<ActivitySessionAttendanceEntity> {
    return this.enrollmentService.markAttendance(activityId, attendanceDto, schoolId);
  }

  // ===============================
  // FEEDBACK MANAGEMENT
  // ===============================

  @Post(':id/feedback')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Submit Feedback for Activity',
    description: 'Submit feedback for an activity',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Feedback submitted successfully',
    type: ActivityFeedbackEntity,
  })
  async submitFeedback(
    @Param('id') activityId: string,
    @Body() feedbackDto: CreateActivityFeedbackDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser('id') submittedBy: string,
  ): Promise<ActivityFeedbackEntity> {
    return this.enrollmentService.submitFeedback(activityId, feedbackDto, schoolId, submittedBy);
  }

  // ===============================
  // QUERY ENDPOINTS - ACTIVITY SPECIFIC
  // ===============================

  @Get(':id/registrations')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Registrations for Activity',
    description: 'Get the list of students registered for an activity',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Registrations retrieved successfully',
    type: PaginatedActivityRegistrationsResponse,
  })
  async getActivityRegistrations(
    @Param('id') activityId: string,
    @Query() query: QueryActivityRegistrationsDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityRegistrationsResponse> {
    return this.queryService.getActivityRegistrations({ ...query, activityId }, schoolId);
  }

  @Get(':id/attendance')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Attendance for Activity',
    description: 'Get the list of attendance records for an activity',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Attendance retrieved successfully',
    type: PaginatedActivityAttendanceResponse,
  })
  async getActivityAttendance(
    @Param('id') activityId: string,
    @Query() query: QueryActivityAttendanceDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityAttendanceResponse> {
    return this.queryService.getActivityAttendance({ ...query, activityId }, schoolId);
  }

  @Get(':id/feedback')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Feedback for Activity',
    description: 'Get the list of feedback for an activity',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Feedback retrieved successfully',
    type: PaginatedActivityFeedbackResponse,
  })
  async getActivityFeedback(
    @Param('id') activityId: string,
    @Query() query: QueryActivityFeedbackDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityFeedbackResponse> {
    return this.queryService.getActivityFeedback({ ...query, activityId }, schoolId);
  }

  // ===============================
  // STUDENT PORTAL ENDPOINTS
  // ===============================

  @Get('student/:studentId/registrations')
  @Auth({
    roles: ['Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get My Registrations',
    description: 'Get the list of activities the student is registered for',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Activities retrieved successfully',
    type: PaginatedActivityRegistrationsResponse,
  })
  async getMyRegistrations(
    @Param('studentId') studentId: string,
    @Query() query: QueryActivityRegistrationsDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: any,
  ): Promise<PaginatedActivityRegistrationsResponse> {
    return this.queryService.getActivityRegistrations({ ...query, studentId }, schoolId, user);
  }

  @Get('student/:studentId/attendance')
  @Auth({
    roles: ['Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get My Attendance',
    description: 'Get the list of attendance records for the student',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Attendance retrieved successfully',
    type: PaginatedActivityAttendanceResponse,
  })
  async getMyAttendance(
    @Param('studentId') studentId: string,
    @Query() query: QueryActivityAttendanceDto,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: any,
  ): Promise<PaginatedActivityAttendanceResponse> {
    return this.queryService.getActivityAttendance({ ...query, studentId }, schoolId, user);
  }

  // ===============================
  // STATISTICS ENDPOINTS
  // ===============================

  @Get('stats/overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Activity Stats',
    description: 'Get the stats for all activities in the school',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Activity stats retrieved successfully',
    type: ActivityStatsEntity,
  })
  async getActivityStats(@CurrentSchool() schoolId: string): Promise<ActivityStatsEntity> {
    return this.statisticsService.getActivityStats(schoolId);
  }

  // ===============================
  // ALL RECORDS ENDPOINTS
  // ===============================

  @Get('registrations/all')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get All Registrations',
    description: 'Get the list of all registrations for all activities in the school',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Registrations retrieved successfully',
    type: PaginatedActivityRegistrationsResponse,
  })
  async getAllRegistrations(
    @Query() query: QueryActivityRegistrationsDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityRegistrationsResponse> {
    return this.queryService.getActivityRegistrations(query, schoolId);
  }

  @Get('attendance/all')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get All Attendance',
    description: 'Get the list of all attendance records for all activities in the school',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Attendance retrieved successfully',
    type: PaginatedActivityAttendanceResponse,
  })
  async getAllAttendance(
    @Query() query: QueryActivityAttendanceDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityAttendanceResponse> {
    return this.queryService.getActivityAttendance(query, schoolId);
  }

  @Get('feedback/all')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get All Feedback',
    description: 'Get the list of all feedback for all activities in the school',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Feedback retrieved successfully',
    type: PaginatedActivityFeedbackResponse,
  })
  async getAllFeedback(
    @Query() query: QueryActivityFeedbackDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedActivityFeedbackResponse> {
    return this.queryService.getActivityFeedback(query, schoolId);
  }
}
