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
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import {
  CreateAcademicCalendarDto,
  QueryAcademicCalendarDto,
  UpdateAcademicCalendarDto,
} from './dto';
import {
  AcademicCalendarEntity,
  AcademicCalendarListResponse,
  CalendarStatsEntity,
  AttendanceConstraintsResponse,
} from './entities';
import { AcademicCalendarService } from './services/academic-calendar.service';
import { AcademicCalendarQueryService } from './services/academic-calendar-query.service';

@ApiTags('Academic Calendar')
@Controller('academic-calendar')
export class AcademicCalendarController {
  constructor(
    private readonly academicCalendarService: AcademicCalendarService,
    private readonly queryService: AcademicCalendarQueryService,
  ) {}

  /**
   * @desc Create a new academic calendar event
   */
  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new academic calendar event' })
  @ApiResponse({
    status: 201,
    type: AcademicCalendarEntity,
    description: 'Calendar event created successfully',
  })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  @ApiResponse({ status: 409, description: 'Event overlaps with existing event' })
  async create(
    @Body() createAcademicCalendarDto: CreateAcademicCalendarDto,
    @CurrentUser() user: any,
  ): Promise<AcademicCalendarEntity> {
    return this.academicCalendarService.create(createAcademicCalendarDto, user);
  }

  /**
   * @desc Get all academic calendar events with filtering and pagination
   */
  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all academic calendar events with filtering and pagination' })
  @ApiResponse({
    status: 200,
    type: AcademicCalendarListResponse,
    description: 'Calendar events retrieved successfully',
  })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  @ApiQuery({ name: 'eventType', required: false, description: 'Filter by event type' })
  @ApiQuery({ name: 'dateFrom', required: false, description: 'Filter by date range start' })
  @ApiQuery({ name: 'dateTo', required: false, description: 'Filter by date range end' })
  @ApiQuery({ name: 'recurringOnly', required: false, description: 'Show only recurring events' })
  async findAll(
    @Query() query: QueryAcademicCalendarDto,
    @CurrentUser() user: any,
  ): Promise<AcademicCalendarListResponse> {
    return this.queryService.findAll(query, user);
  }

  /**
   * @desc Get calendar statistics
   */
  @Get('stats/overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get calendar statistics' })
  @ApiResponse({
    status: 200,
    type: CalendarStatsEntity,
    description: 'Calendar statistics retrieved successfully',
  })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  async getStats(
    @CurrentUser() user: any,
    @Query('academicYearId') academicYearId?: string,
  ): Promise<CalendarStatsEntity> {
    return this.queryService.getStats(user, academicYearId);
  }

  /**
   * @desc Get attendance constraints for a date range
   */
  @Get('attendance/constraints')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get attendance constraints for a date range' })
  @ApiResponse({
    status: 200,
    type: AttendanceConstraintsResponse,
    description: 'Attendance constraints retrieved successfully',
  })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'academicYearId', required: false, description: 'Filter by academic year' })
  async getAttendanceConstraints(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @CurrentUser() user: any,
    @Query('academicYearId') academicYearId?: string,
  ): Promise<AttendanceConstraintsResponse> {
    return this.queryService.getAttendanceConstraints(startDate, endDate, user, academicYearId);
  }

  /**
   * @desc Get a single academic calendar event by ID
   */
  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a single academic calendar event by ID' })
  @ApiResponse({
    status: 200,
    type: AcademicCalendarEntity,
    description: 'Calendar event retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Calendar event not found' })
  @ApiParam({ name: 'id', description: 'Calendar event ID' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ): Promise<AcademicCalendarEntity> {
    return this.queryService.findOne(id, user);
  }

  /**
   * @desc Update an academic calendar event
   */
  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update an academic calendar event' })
  @ApiResponse({
    status: 200,
    type: AcademicCalendarEntity,
    description: 'Calendar event updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Calendar event not found' })
  @ApiResponse({ status: 409, description: 'Event overlaps with existing event' })
  @ApiParam({ name: 'id', description: 'Calendar event ID' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAcademicCalendarDto: UpdateAcademicCalendarDto,
    @CurrentUser() user: any,
  ): Promise<AcademicCalendarEntity> {
    return this.academicCalendarService.update(id, updateAcademicCalendarDto, user);
  }

  /**
   * @desc Delete an academic calendar event
   */
  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete an academic calendar event' })
  @ApiResponse({
    status: 200,
    description: 'Calendar event deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Calendar event not found' })
  @ApiParam({ name: 'id', description: 'Calendar event ID' })
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: any): Promise<void> {
    return this.academicCalendarService.remove(id, user);
  }
}
