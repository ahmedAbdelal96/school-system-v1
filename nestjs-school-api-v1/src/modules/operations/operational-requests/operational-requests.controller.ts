import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';
import { OperationalRequestsService } from './operational-requests.service';
import {
  CancelRequestDto,
  CreateEarlyLeaveDto,
  CreateParentAbsenceDto,
  CreateStaffRequestDto,
  QueryOperationalRequestsDto,
  ReviewRequestDto,
} from './dto/operational-request.dto';

@ApiTags('Operational Requests')
@ApiBearerAuth()
@Controller('requests')
export class OperationalRequestsController {
  constructor(private readonly service: OperationalRequestsService) {}

  @Get('parent')
  @Auth({ permissions: ['requests:view:parent'], requireSchoolAccess: true })
  listParent(
    @Query() query: QueryOperationalRequestsDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.listParentRequests(query, user, schoolId);
  }

  @Post('parent/absence')
  @Auth({ permissions: ['requests:create:parent'], requireSchoolAccess: true })
  createAbsence(
    @Body() dto: CreateParentAbsenceDto,
    @Query('studentId') studentId: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.createParentAbsence(dto, studentId, user, schoolId);
  }

  @Post('parent/early-leave')
  @Auth({ permissions: ['requests:create:parent'], requireSchoolAccess: true })
  createEarlyLeave(
    @Body() dto: CreateEarlyLeaveDto,
    @Query('studentId') studentId: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.createEarlyLeave(dto, studentId, user, schoolId);
  }

  @Get('parent/:id')
  @Auth({ permissions: ['requests:view:parent'], requireSchoolAccess: true })
  getParent(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.getParentRequest(id, user, schoolId);
  }

  @Patch('parent/:id/cancel')
  @Auth({ permissions: ['requests:cancel:parent'], requireSchoolAccess: true })
  cancelParent(
    @Param('id') id: string,
    @Body() dto: CancelRequestDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.cancelParentRequest(id, dto, user, schoolId);
  }

  @Get('staff')
  @Auth({ permissions: ['requests:view:staff'], requireSchoolAccess: true })
  listStaff(
    @Query() query: QueryOperationalRequestsDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.listStaffRequests(query, user, schoolId);
  }

  @Post('staff')
  @Auth({ permissions: ['requests:create:staff'], requireSchoolAccess: true })
  createStaff(
    @Body() dto: CreateStaffRequestDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.createStaffRequest(dto, user, schoolId);
  }

  @Get('staff/:id')
  @Auth({ permissions: ['requests:view:staff'], requireSchoolAccess: true })
  getStaff(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.getStaffRequest(id, user, schoolId);
  }

  @Patch('staff/:id/cancel')
  @Auth({ permissions: ['requests:cancel:staff'], requireSchoolAccess: true })
  cancelStaff(
    @Param('id') id: string,
    @Body() dto: CancelRequestDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.cancelStaffRequest(id, dto, user, schoolId);
  }

  @Get('management')
  @Auth({ permissions: ['requests:view:management'], requireSchoolAccess: true })
  listManagement(@Query() query: QueryOperationalRequestsDto, @CurrentSchool() schoolId: string) {
    return this.service.listManagementRequests(query, schoolId);
  }

  @Get('management/:id')
  @Auth({ permissions: ['requests:view:management'], requireSchoolAccess: true })
  getManagement(@Param('id') id: string, @CurrentSchool() schoolId: string) {
    return this.service.getManagementRequest(id, schoolId);
  }

  @Patch('management/:id/approve')
  @Auth({ permissions: ['requests:approve'], requireSchoolAccess: true })
  approve(
    @Param('id') id: string,
    @Body() dto: ReviewRequestDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.approve(id, dto, user, schoolId);
  }

  @Patch('management/:id/reject')
  @Auth({ permissions: ['requests:reject'], requireSchoolAccess: true })
  reject(
    @Param('id') id: string,
    @Body() dto: ReviewRequestDto,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.reject(id, dto, user, schoolId);
  }
}
