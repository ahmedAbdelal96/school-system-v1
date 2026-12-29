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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { DriverRoutesService } from './services/driver-routes.service';
import { DriverTripsService } from './services/driver-trips.service';
import { DriverTripActionDto, StartDriverTripDto } from './dto/driver-trip.dto';

import {
  BusService,
  RouteService,
  TransportQueryService,
  BusAttendanceService,
  TripService,
} from './services';
import {
  CreateBusDto,
  UpdateBusDto,
  AssignDriverDto,
  AddSupervisorDto,
  BusCheckInDto,
  BulkBusCheckInDto,
  QueryBusesDto,
  CreateBusRouteDto,
  UpdateBusRouteDto,
  AssignBusToRouteDto,
  QueryBusRoutesDto,
  AssignStudentToRouteDto,
  BulkAssignStudentsDto,
} from './dto';
import {
  BusEntity,
  BusRouteEntity,
  StudentBusEntity,
  PaginatedBusesResponse,
  PaginatedRoutesResponse,
} from './entities';
import { Auth, CurrentUser } from '../../platform/auth/decorators';

@ApiTags('Transport')
@Controller('transport')
@ApiBearerAuth()
export class TransportController {
  constructor(
    private readonly busService: BusService,
    private readonly routeService: RouteService,
    private readonly queryService: TransportQueryService,
    private readonly busAttendanceService: BusAttendanceService,
    private readonly tripService: TripService,
    private readonly driverRoutesService: DriverRoutesService,
    private readonly driverTripsService: DriverTripsService,
  ) {}

  // ===============================
  // BUS MANAGEMENT APIs
  // ===============================

  @Post('buses')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إنشاء حافلة جديدة' })
  @ApiResponse({ status: HttpStatus.CREATED, type: BusEntity })
  async createBus(
    @Body() dto: CreateBusDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity> {
    return this.busService.create(dto, schoolId);
  }

  @Get('buses')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'قائمة الحافلات' })
  @ApiResponse({ status: HttpStatus.OK, type: PaginatedBusesResponse })
  async findBuses(
    @Query() query: QueryBusesDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<PaginatedBusesResponse> {
    return this.queryService.findBuses(query, schoolId);
  }

  @Get('buses/stats')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إحصائيات الحافلات' })
  @ApiResponse({ status: HttpStatus.OK })
  async getBusStatistics(@CurrentUser('schoolId') schoolId: string) {
    return this.queryService.getBusStatistics(schoolId);
  }

  @Get('buses/:id')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تفاصيل حافلة محددة' })
  @ApiResponse({ status: HttpStatus.OK, type: BusEntity })
  async findBusById(
    @Param('id') busId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity | null> {
    return this.queryService.findBusById(busId, schoolId, true);
  }

  @Put('buses/:id')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تحديث حافلة' })
  @ApiResponse({ status: HttpStatus.OK, type: BusEntity })
  async updateBus(
    @Param('id') busId: string,
    @Body() dto: UpdateBusDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity> {
    return this.busService.update(busId, dto, schoolId);
  }

  @Delete('buses/:id')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'حذف حافلة (Soft Delete)' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async deleteBus(
    @Param('id') busId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.busService.delete(busId, schoolId, userId);
  }

  @Put('buses/:id/restore')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'استعادة حافلة محذوفة' })
  @ApiResponse({ status: HttpStatus.OK, type: BusEntity })
  async restoreBus(
    @Param('id') busId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity> {
    return this.busService.restore(busId, schoolId);
  }

  @Put('buses/:id/driver')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تخصيص سائق لحافلة' })
  @ApiResponse({ status: HttpStatus.OK, type: BusEntity })
  async assignDriver(
    @Param('id') busId: string,
    @Body() dto: AssignDriverDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity> {
    return this.busService.assignDriver(busId, dto, schoolId);
  }

  @Delete('buses/:id/driver')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'إزالة السائق من الحافلة' })
  @ApiResponse({ status: HttpStatus.OK, type: BusEntity })
  async removeDriver(
    @Param('id') busId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusEntity> {
    return this.busService.removeDriver(busId, schoolId);
  }

  // ===============================
  // SUPERVISOR MANAGEMENT APIs (جديد)
  // ===============================

  @Post('buses/:id/supervisors')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إضافة مشرف/داده للحافلة' })
  @ApiResponse({ status: HttpStatus.CREATED })
  async addSupervisor(
    @Param('id') busId: string,
    @Body() dto: AddSupervisorDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<{ message: string }> {
    await this.busService.addSupervisor(busId, dto.supervisorId, schoolId, {
      role: dto.role,
      phone: dto.phone,
      emergencyPhone: dto.emergencyPhone,
    });
    return { message: 'تم إضافة المشرف بنجاح' };
  }

  @Get('buses/:id/supervisors')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'قائمة مشرفي الحافلة' })
  @ApiResponse({ status: HttpStatus.OK })
  async getBusSupervisors(@Param('id') busId: string, @CurrentUser('schoolId') schoolId: string) {
    return this.busService.getBusSupervisors(busId, schoolId);
  }

  @Delete('buses/:busId/supervisors/:supervisorId')
  @Auth({ permissions: ['transport:buses:manage'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'إزالة مشرف من الحافلة' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async removeSupervisor(
    @Param('supervisorId') supervisorId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.busService.removeSupervisor(supervisorId, schoolId, userId);
  }

  // ===============================
  // BUS ATTENDANCE APIs (جديد - ربط مع Attendance)
  // ===============================

  @Post('buses/:id/check-in')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تسجيل ركوب طالب للباص' })
  @ApiResponse({ status: HttpStatus.CREATED })
  async checkIn(
    @Param('id') busId: string,
    @Body() dto: BusCheckInDto,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.busAttendanceService.recordBusCheckIn(dto.studentId, busId, schoolId, {
      routeId: dto.routeId,
      method: dto.method,
      deviceId: dto.deviceId,
      recordedBy: userId,
    });
  }

  @Post('buses/:id/check-out')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تسجيل نزول طالب من الباص' })
  @ApiResponse({ status: HttpStatus.CREATED })
  async checkOut(
    @Param('id') busId: string,
    @Body() dto: BusCheckInDto,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.busAttendanceService.recordBusCheckOut(dto.studentId, busId, schoolId, {
      method: dto.method,
      deviceId: dto.deviceId,
      recordedBy: userId,
    });
  }

  @Post('buses/:id/bulk-check-in')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تسجيل ركوب عدة طلاب للباص' })
  @ApiResponse({ status: HttpStatus.CREATED })
  async bulkCheckIn(
    @Param('id') busId: string,
    @Body() dto: BulkBusCheckInDto,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.busAttendanceService.bulkCheckIn(dto.studentIds, busId, schoolId, {
      routeId: dto.routeId,
      method: dto.method,
      deviceId: dto.deviceId,
      recordedBy: userId,
    });
  }

  @Get('buses/:id/students-on-bus')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'الطلاب المتواجدين حالياً في الباص' })
  @ApiResponse({ status: HttpStatus.OK })
  async getStudentsOnBus(@Param('id') busId: string, @CurrentUser('schoolId') schoolId: string) {
    return this.busAttendanceService.getStudentsOnBus(busId, schoolId);
  }

  @Get('buses/:id/attendance-stats')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إحصائيات حضور الباص' })
  @ApiResponse({ status: HttpStatus.OK })
  async getBusAttendanceStats(
    @Param('id') busId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.busAttendanceService.getBusAttendanceStats(busId, schoolId);
  }

  @Get('students/:studentId/bus-history')
  @Auth({ permissions: ['transport:attendance:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'سجل ركوب الطالب للباص' })
  @ApiResponse({ status: HttpStatus.OK })
  async getStudentBusHistory(
    @Param('studentId') studentId: string,
    @Query('date') date: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.busAttendanceService.getStudentBusHistory(
      studentId,
      schoolId,
      date ? new Date(date) : undefined,
    );
  }

  // ===============================
  // ROUTE MANAGEMENT APIs
  // ===============================

  @Post('routes')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إنشاء خط سير جديد' })
  @ApiResponse({ status: HttpStatus.CREATED, type: BusRouteEntity })
  async createRoute(
    @Body() dto: CreateBusRouteDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity> {
    return this.routeService.create(dto, schoolId);
  }

  @Get('routes')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'قائمة خطوط السير' })
  @ApiResponse({ status: HttpStatus.OK, type: PaginatedRoutesResponse })
  async findRoutes(
    @Query() query: QueryBusRoutesDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<PaginatedRoutesResponse> {
    return this.queryService.findRoutes(query, schoolId);
  }

  @Get('routes/:id')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تفاصيل خط سير محدد' })
  @ApiResponse({ status: HttpStatus.OK, type: BusRouteEntity })
  async findRouteById(
    @Param('id') routeId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity | null> {
    return this.queryService.findRouteById(routeId, schoolId, true);
  }

  @Put('routes/:id')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تحديث خط سير' })
  @ApiResponse({ status: HttpStatus.OK, type: BusRouteEntity })
  async updateRoute(
    @Param('id') routeId: string,
    @Body() dto: UpdateBusRouteDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity> {
    return this.routeService.update(routeId, dto, schoolId);
  }

  @Delete('routes/:id')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'حذف خط سير (Soft Delete)' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async deleteRoute(
    @Param('id') routeId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.routeService.delete(routeId, schoolId, userId);
  }

  @Put('routes/:id/bus')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تخصيص حافلة لخط سير' })
  @ApiResponse({ status: HttpStatus.OK, type: BusRouteEntity })
  async assignBusToRoute(
    @Param('id') routeId: string,
    @Body() dto: AssignBusToRouteDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity> {
    return this.routeService.assignBus(routeId, dto, schoolId);
  }

  @Delete('routes/:id/bus')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'إزالة الحافلة من خط السير' })
  @ApiResponse({ status: HttpStatus.OK, type: BusRouteEntity })
  async removeBusFromRoute(
    @Param('id') routeId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity> {
    return this.routeService.removeBus(routeId, schoolId);
  }

  // ===============================
  // STUDENT ASSIGNMENT APIs
  // ===============================

  @Post('students/assign')
  @Auth({ permissions: ['transport:students:assign'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تخصيص طالب لخط سير' })
  @ApiResponse({ status: HttpStatus.CREATED, type: StudentBusEntity })
  async assignStudent(
    @Body() dto: AssignStudentToRouteDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<StudentBusEntity> {
    return this.routeService.assignStudent(dto, schoolId);
  }

  @Post('students/bulk-assign')
  @Auth({ permissions: ['transport:students:assign'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تخصيص عدة طلاب لخطوط سير' })
  @ApiResponse({ status: HttpStatus.CREATED })
  async bulkAssignStudents(
    @Body() dto: BulkAssignStudentsDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<{ success: number; failed: number }> {
    return this.routeService.bulkAssignStudents(dto, schoolId);
  }

  @Delete('students/:studentId/routes/:routeId')
  @Auth({ permissions: ['transport:students:assign'], requireSchoolAccess: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'إزالة طالب من خط سير' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async removeStudentFromRoute(
    @Param('studentId') studentId: string,
    @Param('routeId') routeId: string,
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.routeService.removeStudent({ studentId, routeId }, schoolId, userId);
  }

  @Get('routes/:id/students')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'طلاب خط سير محدد' })
  @ApiResponse({ status: HttpStatus.OK, type: [StudentBusEntity] })
  async getRouteStudents(
    @Param('id') routeId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<StudentBusEntity[]> {
    return this.routeService.getRouteStudents(routeId, schoolId);
  }

  @Get('students/:id/routes')
  @Auth({ permissions: ['transport:routes:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'خطوط سير طالب محدد' })
  @ApiResponse({ status: HttpStatus.OK, type: [BusRouteEntity] })
  async getStudentRoutes(
    @Param('id') studentId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<BusRouteEntity[]> {
    return this.routeService.getStudentRoutes(studentId, schoolId);
  }

  // ===============================
  // TRIP MANAGEMENT APIs (New)
  // ===============================

  @Get('driver/routes')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async driverRoutes(@CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverRoutesService.list(schoolId, userId);
  }

  @Get('driver/routes/:id')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async driverRoute(@Param('id', ParseUUIDPipe) routeId: string, @CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverRoutesService.roster(schoolId, userId, routeId);
  }

  @Post('driver/trips')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async startDriverTrip(@Body() body: StartDriverTripDto, @CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverTripsService.start(schoolId, userId, body.routeId);
  }

  @Get('driver/trips/:id')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async driverTrip(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverTripsService.detail(schoolId, userId, id);
  }

  @Post('driver/trips/:id/events')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async driverTripEvent(@Param('id', ParseUUIDPipe) id: string, @Body() body: DriverTripActionDto, @CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverTripsService.record(schoolId, userId, id, body.studentId, body.action, body.requestId);
  }

  @Post('driver/trips/:id/end')
  @Auth({ roles: ['BusDriver'], requireSchoolAccess: true })
  async endDriverTrip(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('schoolId') schoolId: string, @CurrentUser('id') userId: string) {
    return this.driverTripsService.end(schoolId, userId, id);
  }

  @Get('trips/active')
  @Auth({ permissions: ['transport:trips:view'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'الحصول على الرحلات النشطة حالياً' })
  async getActiveTrips(@CurrentUser('schoolId') schoolId: string) {
    return this.tripService.getActiveTrips(schoolId);
  }

  @Post('trips/start')
  @Auth({ permissions: ['transport:trips:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'بدء رحلة جديدة' })
  async startTrip(
    @Body() body: { routeId: string; busId: string },
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.tripService.startTrip(body.routeId, body.busId, schoolId);
  }

  @Post('trips/:id/end')
  @Auth({ permissions: ['transport:trips:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'إنهاء رحلة' })
  async endTrip(@Param('id') tripId: string, @CurrentUser('schoolId') schoolId: string) {
    return this.tripService.endTrip(tripId, schoolId);
  }

  @Post('trips/:id/location')
  @Auth({ permissions: ['transport:trips:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تحديث موقع الرحلة' })
  async updateLocation(
    @Param('id') tripId: string,
    @Body() location: { lat: number; lng: number },
  ) {
    return this.tripService.updateLastLocation(tripId, location);
  }

  @Post('trips/:id/log')
  @Auth({ permissions: ['transport:trips:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'تسجيل حدث (ركوب/نزول) في الرحلة' })
  async logTripAction(
    @Param('id') tripId: string,
    @Body() dto: any,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.tripService.logAction(tripId, dto, schoolId);
  }

  @Post('trips/sync')
  @Auth({ permissions: ['transport:trips:manage'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'مزامنة سجلات الرحلة (Offline Mode)' })
  async syncTripLogs(@Body() body: { logs: any[] }, @CurrentUser('schoolId') schoolId: string) {
    return this.tripService.syncLogs(body.logs, schoolId);
  }
}
