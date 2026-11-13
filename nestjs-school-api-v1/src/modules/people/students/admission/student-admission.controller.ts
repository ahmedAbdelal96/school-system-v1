import { Body, Controller, Get, Param, Patch, Post, Query, Request } from '@nestjs/common';
import { Auth, CurrentSchool } from '../../../platform/auth/decorators';
import {
  CheckStudentAdmissionDuplicatesDto,
  CreateStudentAdmissionDto,
  UpdateStudentAdmissionStatusDto,
} from './dto/student-admission.dto';
import { StudentAdmissionService } from './student-admission.service';

@Controller('student-admissions')
@Auth({ roles: ['Admin', 'Superadmin'], requireSchoolAccess: true })
export class StudentAdmissionController {
  constructor(private readonly service: StudentAdmissionService) {}

  @Get('check')
  check(@Query() dto: CheckStudentAdmissionDuplicatesDto, @CurrentSchool() schoolId: string) {
    return this.service.checkDuplicates(schoolId, dto);
  }

  @Post()
  create(
    @Body() dto: CreateStudentAdmissionDto,
    @CurrentSchool() schoolId: string,
    @Request() request: { user?: { id?: string } },
  ) {
    return this.service.create(schoolId, dto, request.user?.id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateStudentAdmissionStatusDto,
    @CurrentSchool() schoolId: string,
  ) {
    return this.service.updateStatus(schoolId, id, dto.status);
  }
}
