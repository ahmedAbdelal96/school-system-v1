import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { AttendanceService } from './services/attendance.service';
import { AttendanceQueryService } from './services/attendance-query.service';
import { CheckInDto, CheckOutDto, QueryAttendanceDto } from './dto';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';

@ApiTags('Attendance Management (Enterprise)')
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly queryService: AttendanceQueryService,
  ) {}

  private resolveSchoolScope(
    currentSchoolId?: string | null,
    requestedSchoolId?: string | null,
  ): string {
    if (currentSchoolId && requestedSchoolId && currentSchoolId !== requestedSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const effectiveSchoolId = currentSchoolId ?? requestedSchoolId;
    if (!effectiveSchoolId) {
      throw new BadRequestException('schoolId is required');
    }

    return effectiveSchoolId;
  }

  @Post('check-in')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Staff', 'Security', 'Receptionist'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create check-in event',
    description: 'Record student check-in at location (start of session)',
  })
  @ApiResponse({
    status: 201,
    description: 'Check-in created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or validation failed',
  })
  @ApiResponse({
    status: 409,
    description: 'Student already checked-in at this location',
  })
  async checkIn(
    @Body() checkInDto: CheckInDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const dataWithDate = {
      ...checkInDto,
      schoolId: this.resolveSchoolScope(schoolId, checkInDto.schoolId),
      timestamp: checkInDto.timestamp ? new Date(checkInDto.timestamp) : undefined,
    };
    return this.attendanceService.checkIn(dataWithDate, userId);
  }

  @Post('check-out')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Staff', 'Security', 'Receptionist'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create check-out event',
    description: 'Record student check-out (end of session)',
  })
  @ApiResponse({
    status: 201,
    description: 'Check-out created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Check-in not found or validation failed',
  })
  @ApiResponse({
    status: 409,
    description: 'Check-out already exists for this session',
  })
  async checkOut(
    @Body() checkOutDto: CheckOutDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const dataWithDate = {
      ...checkOutDto,
      schoolId: this.resolveSchoolScope(schoolId, checkOutDto.schoolId),
      timestamp: checkOutDto.timestamp ? new Date(checkOutDto.timestamp) : undefined,
    };
    return this.attendanceService.checkOut(checkOutDto.sessionId, dataWithDate, userId);
  }

  @Post('bulk/check-in')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Bulk check-in',
    description: 'Create multiple check-in records at once (e.g., entire class)',
  })
  @ApiResponse({
    status: 201,
    description: 'Bulk check-in completed',
  })
  async bulkCheckIn(
    @Body() dto: { records: CheckInDto[] },
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    const recordsWithDates = dto.records.map((record) => ({
      ...record,
      schoolId: this.resolveSchoolScope(schoolId, record.schoolId),
      timestamp: record.timestamp ? new Date(record.timestamp) : undefined,
    }));
    return this.attendanceService.bulkCheckIn(recordsWithDates, userId);
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'List attendance records',
    description: 'Get paginated list of attendance records with filters',
  })
  @ApiResponse({
    status: 200,
    description: 'Attendance records retrieved successfully',
  })
  async findAllScoped(
    @Query() query: QueryAttendanceDto,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    const filters = {
      schoolId,
      studentId: query.studentId,
      locationType: query.locationType,
      locationId: query.locationId,
      dateFrom: query.dateFrom ? new Date(query.dateFrom) : undefined,
      dateTo: query.dateTo ? new Date(query.dateTo) : undefined,
      includeDeleted: query.includeDeleted,
    };

    const pagination = {
      page: query.page,
      limit: query.limit,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    };

    return this.queryService.findAll(filters, pagination, user);
  }

  @Get('student/:studentId/current')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get student current location',
    description: 'Get where student is right now (real-time)',
  })
  @ApiParam({
    name: 'studentId',
    description: 'Student UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Current location retrieved (or null if not checked-in)',
  })
  async getStudentCurrentLocation(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId: string,
    @CurrentUser() user?: any,
  ) {
    return this.queryService.getStudentCurrentLocation(studentId, schoolId, user);
  }

  @Get('active')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get active sessions',
    description: 'Get all students currently checked-in (real-time)',
  })
  @ApiResponse({
    status: 200,
    description: 'Active sessions retrieved',
  })
  async getActiveSessions(
    @CurrentSchool() schoolId: string,
    @Query('locationType') locationType?: string,
  ) {
    return this.queryService.getActiveSessions(schoolId, locationType as any);
  }

  @Get('dashboard')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get dashboard data',
    description: 'Get complete dashboard data for admin (real-time)',
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard data retrieved',
  })
  async getDashboardData(@CurrentSchool() schoolId: string) {
    return this.queryService.getDashboardData(schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get attendance record by ID',
    description: 'Retrieve single attendance record',
  })
  @ApiParam({
    name: 'id',
    description: 'Attendance record UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Attendance record found',
  })
  @ApiResponse({
    status: 404,
    description: 'Attendance record not found',
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.queryService.findOne(id, false, schoolId, user);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update attendance record',
    description: 'Update attendance record fields (timestamp, status, location, etc.)',
  })
  @ApiParam({
    name: 'id',
    description: 'Attendance record UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Attendance record updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Attendance record not found',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: any,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.attendanceService.update(id, updateDto, userId, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft delete attendance record',
    description: 'Mark attendance record as deleted (can be restored)',
  })
  @ApiParam({
    name: 'id',
    description: 'Attendance record UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 204,
    description: 'Attendance record soft deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Attendance record not found',
  })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    await this.attendanceService.remove(id, userId, schoolId);
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Restore soft-deleted attendance record',
    description: 'Restore a previously deleted attendance record',
  })
  @ApiParam({
    name: 'id',
    description: 'Attendance record UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Attendance record restored successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Attendance record not found or not deleted',
  })
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.attendanceService.restore(id, userId, schoolId);
  }

  @Delete(':id/hard')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Hard delete attendance record (PERMANENT)',
    description: 'Permanently delete attendance record - IRREVERSIBLE! Admin only.',
  })
  @ApiParam({
    name: 'id',
    description: 'Attendance record UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 204,
    description: 'Attendance record permanently deleted',
  })
  @ApiResponse({
    status: 404,
    description: 'Attendance record not found',
  })
  async hardDelete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    await this.attendanceService.hardDelete(id, userId, schoolId);
  }
}
