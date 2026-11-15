import { Body, Controller, Get, Param, Post, Query, Request } from '@nestjs/common';
import { Auth, CurrentSchool } from '../../../platform/auth/decorators';
import {
  AssignStudentPlacementDto,
  BulkAssignStudentPlacementDto,
  EnrollStudentDto,
  MoveStudentPlacementDto,
  PendingPlacementQueryDto,
  RemoveStudentPlacementDto,
} from './student-placement.dto';
import { StudentPlacementService } from './student-placement.service';

@Controller('student-placements')
@Auth({
  roles: ['Admin', 'Manager', 'Superadmin'],
  permissions: ['VIEW_STUDENTS'],
  schoolScoped: true,
})
export class StudentPlacementController {
  constructor(private readonly service: StudentPlacementService) {}

  @Get('pending')
  getPending(@CurrentSchool() schoolId: string, @Query() query: PendingPlacementQueryDto) {
    return this.service.getPending(schoolId, query);
  }

  @Get('classes')
  getClasses(@CurrentSchool() schoolId: string, @Query() query: PendingPlacementQueryDto) {
    return this.service.getClasses(schoolId, query);
  }

  @Get('students/:studentId')
  getEnrollment(
    @CurrentSchool() schoolId: string,
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId: string,
  ) {
    return this.service.getEnrollment(schoolId, studentId, academicYearId);
  }

  @Get('students/:studentId/enrollments')
  getAllEnrollments(@CurrentSchool() schoolId: string, @Param('studentId') studentId: string) {
    return this.service.getAllEnrollments(schoolId, studentId);
  }

  @Post('enroll')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  enroll(@CurrentSchool() schoolId: string, @Body() dto: EnrollStudentDto, @Request() req: any) {
    return this.service.enroll(schoolId, dto, req.user?.id);
  }

  @Get('students/:studentId/history')
  getHistory(
    @CurrentSchool() schoolId: string,
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId: string,
  ) {
    return this.service.getHistory(schoolId, studentId, academicYearId);
  }

  @Post('assign')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  assign(
    @CurrentSchool() schoolId: string,
    @Body() dto: AssignStudentPlacementDto,
    @Request() req: any,
  ) {
    return this.service.assign(schoolId, dto, req.user?.id);
  }

  @Post('move')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  move(
    @CurrentSchool() schoolId: string,
    @Body() dto: MoveStudentPlacementDto,
    @Request() req: any,
  ) {
    return this.service.move(schoolId, dto, req.user?.id);
  }

  @Post('remove')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  remove(
    @CurrentSchool() schoolId: string,
    @Body() dto: RemoveStudentPlacementDto,
    @Request() req: any,
  ) {
    return this.service.remove(schoolId, dto, req.user?.id);
  }

  @Post('bulk-assign')
  @Auth({
    roles: ['Admin', 'Manager', 'Superadmin'],
    permissions: ['UPDATE_STUDENTS'],
    schoolScoped: true,
  })
  bulkAssign(
    @CurrentSchool() schoolId: string,
    @Body() dto: BulkAssignStudentPlacementDto,
    @Request() req: any,
  ) {
    return this.service.bulkAssign(schoolId, dto, req.user?.id);
  }
}
