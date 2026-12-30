import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Auth, CurrentSchool, CurrentUser, Public } from '../../platform/auth/decorators';
import { AdminOperationsService } from './admin-operations.service';

const ADMIN = ['Admin', 'Manager', 'Receptionist'];
const ACTIVITY = ['Admin', 'Manager', 'Teacher', 'Receptionist'];
const CLINIC = ['Admin', 'Manager', 'Nurse'];
const LIBRARY = ['Admin', 'Manager', 'Librarian'];
const TRANSPORT = ['Admin', 'Manager', 'Receptionist'];
const HR = ['Admin', 'Manager', 'HR'];
const GATE = ['Admin', 'Manager', 'Security', 'Receptionist'];

@ApiTags('Admin Operations')
@Controller('admin-operations')
export class AdminOperationsController {
  constructor(private readonly ops: AdminOperationsService) {}
  private school(id?: string | null): string {
    if (!id) throw new ForbiddenException('يجب اختيار مدرسة');
    return id;
  }
  private user(u?: { id?: string; sub?: string }): string {
    const id = u?.id ?? u?.sub;
    if (!id) throw new ForbiddenException('المستخدم غير مسجل الدخول');
    return id;
  }

  // Activities
  @Get('activities/overview')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  @ApiOperation({ summary: 'Activities overview: upcoming, full, templates, waitlist totals' })
  overview(@CurrentSchool() s?: string) {
    return this.ops.activityOverview(this.school(s));
  }

  @Post('activities')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  createActivity(@Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.createActivity(this.school(s), dto);
  }

  @Post('activities/:id/bulk-register')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  bulkRegister(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.bulkRegister(this.school(s), id, dto);
  }

  @Post('activities/:id/consent')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  consent(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.setConsent(this.school(s), id, dto?.studentId, Boolean(dto?.approved));
  }

  @Post('activities/:id/cancel-registration')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  cancel(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.cancelRegistration(this.school(s), id, dto?.studentId);
  }

  @Get('activities/:id/participants')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  participants(@Param('id') id: string, @CurrentSchool() s?: string) {
    return this.ops.participants(this.school(s), id);
  }

  @Post('activities/:id/attendance')
  @ApiBearerAuth()
  @Auth({ roles: ACTIVITY, requireSchoolAccess: true })
  activityAttendance(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.bulkActivityAttendance(this.school(s), id, dto);
  }

  // Clinic
  @Get('clinic/follow-ups')
  @ApiBearerAuth()
  @Auth({ roles: CLINIC, requireSchoolAccess: true })
  followUps(@Query('status') status: string, @CurrentSchool() s?: string) {
    return this.ops.listFollowUps(this.school(s), status || 'open');
  }

  @Post('clinic/follow-ups')
  @ApiBearerAuth()
  @Auth({ roles: CLINIC, requireSchoolAccess: true })
  createFollowUp(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.createFollowUp(this.school(s), this.user(u), dto);
  }

  @Post('clinic/follow-ups/:id/close')
  @ApiBearerAuth()
  @Auth({ roles: CLINIC, requireSchoolAccess: true })
  closeFollowUp(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentSchool() s?: string,
    @CurrentUser() u?: any,
  ) {
    return this.ops.closeFollowUp(this.school(s), this.user(u), id, dto?.note);
  }

  // Library
  @Post('library/borrow-by-scan')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  borrowByScan(@Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.borrowByScan(this.school(s), dto);
  }

  @Get('library/overdue')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  overdue(@CurrentSchool() s?: string) {
    return this.ops.overdueLoans(this.school(s));
  }

  @Post('library/overdue/remind')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  remind(@CurrentSchool() s?: string) {
    return this.ops.remindOverdue(this.school(s));
  }

  @Post('library/stocktakes')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  startStocktake(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.startStocktake(this.school(s), this.user(u), dto?.note);
  }

  @Post('library/stocktakes/:id/count')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  count(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.countInStocktake(this.school(s), id, dto);
  }

  @Post('library/stocktakes/:id/close')
  @ApiBearerAuth()
  @Auth({ roles: LIBRARY, requireSchoolAccess: true })
  closeStocktake(@Param('id') id: string, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.closeStocktake(this.school(s), this.user(u), id);
  }

  // Transport
  @Post('transport/routes/:id/stops')
  @ApiBearerAuth()
  @Auth({ roles: TRANSPORT, requireSchoolAccess: true })
  addStop(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.addStop(this.school(s), id, dto);
  }

  @Post('transport/routes/:id/bulk-assign')
  @ApiBearerAuth()
  @Auth({ roles: TRANSPORT, requireSchoolAccess: true })
  bulkAssign(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.bulkAssignTransport(this.school(s), id, dto);
  }

  @Get('transport/routes/:id/manifest')
  @ApiBearerAuth()
  @Auth({ roles: TRANSPORT, requireSchoolAccess: true })
  manifest(@Param('id') id: string, @CurrentSchool() s?: string) {
    return this.ops.routeManifest(this.school(s), id);
  }

  // HR
  @Get('hr/leave-policy')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  leavePolicy(@CurrentSchool() s?: string) {
    return this.ops.getLeavePolicy(this.school(s));
  }

  @Patch('hr/leave-policy')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  upsertLeavePolicy(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.upsertLeavePolicy(this.school(s), this.user(u), dto);
  }

  @Get('hr/employees')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  employees(@CurrentSchool() s?: string) {
    return this.ops.employees(this.school(s));
  }

  @Get('hr/employee-attendance')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  attendanceDay(@Query('date') date: string, @CurrentSchool() s?: string) {
    return this.ops.employeeAttendanceDay(this.school(s), date);
  }

  @Post('hr/employee-attendance/bulk')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  bulkAttendance(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.bulkEmployeeAttendance(this.school(s), this.user(u), dto);
  }

  @Get('hr/vacancies')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  vacancies(@CurrentSchool() s?: string) {
    return this.ops.listVacancies(this.school(s));
  }

  @Post('hr/vacancies')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  createVacancy(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.createVacancy(this.school(s), this.user(u), dto);
  }

  @Post('hr/vacancies/:id/applications')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  addApplication(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.addJobApplication(this.school(s), id, dto);
  }

  @Patch('hr/job-applications/:id')
  @ApiBearerAuth()
  @Auth({ roles: HR, requireSchoolAccess: true })
  jobStatus(@Param('id') id: string, @Body() dto: any, @CurrentSchool() s?: string) {
    return this.ops.setJobApplicationStatus(this.school(s), id, dto?.status);
  }

  // Admissions admin
  @Get('admissions/link')
  @ApiBearerAuth()
  @Auth({ roles: ADMIN, requireSchoolAccess: true })
  admissionLink(@CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.ensureAdmissionLink(this.school(s), this.user(u));
  }

  @Get('admissions')
  @ApiBearerAuth()
  @Auth({ roles: ADMIN, requireSchoolAccess: true })
  admissions(@Query('status') status: string, @CurrentSchool() s?: string) {
    return this.ops.listAdmissions(this.school(s), status);
  }

  @Patch('admissions/:id/review')
  @ApiBearerAuth()
  @Auth({ roles: ADMIN, requireSchoolAccess: true })
  review(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentSchool() s?: string,
    @CurrentUser() u?: any,
  ) {
    return this.ops.reviewAdmission(this.school(s), this.user(u), id, dto);
  }

  @Post('admissions/:id/convert')
  @ApiBearerAuth()
  @Auth({ roles: ADMIN, requireSchoolAccess: true })
  convert(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentSchool() s?: string,
    @CurrentUser() u?: any,
  ) {
    return this.ops.convertAdmission(this.school(s), this.user(u), id, dto);
  }

  // Gate
  @Post('gate/passes')
  @ApiBearerAuth()
  @Auth({ roles: GATE, requireSchoolAccess: true })
  issuePass(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.issueGatePass(this.school(s), this.user(u), dto?.studentId);
  }

  @Post('gate/scan')
  @ApiBearerAuth()
  @Auth({ roles: GATE, requireSchoolAccess: true })
  gateScan(@Body() dto: any, @CurrentSchool() s?: string, @CurrentUser() u?: any) {
    return this.ops.gateScan(this.school(s), this.user(u), dto);
  }

  // Public admission (no account; school resolved from unguessable code)
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('public/admission/:code')
  @ApiOperation({ summary: 'Public admission form info for a school link' })
  publicInfo(@Param('code') code: string) {
    return this.ops.publicAdmissionInfo(code);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('public/admission/:code')
  submit(@Param('code') code: string, @Body() dto: any, @Ip() ip: string, @Req() req: any) {
    return this.ops.submitAdmission(code, dto, ip || req?.ip);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Get('public/admission/:code/status')
  status(@Param('code') code: string, @Query('trackingCode') t: string, @Query('phone') p: string) {
    return this.ops.admissionStatus(code, t, p);
  }
}
