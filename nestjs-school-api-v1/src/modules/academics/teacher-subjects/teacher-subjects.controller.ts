import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth } from '../../platform/auth/decorators';
import { CurrentUser } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CreateTeacherSubjectDto, QueryTeacherSubjectsDto, UpdateTeacherSubjectDto } from './dto';
import {
  PaginatedTeacherSubjectsResponse,
  TeacherSubjectWithRelations,
} from './entities/teacher-subject.entity';
import { TeacherSubjectsService } from './teacher-subjects.service';

@ApiTags('Teacher Subjects')
@ApiBearerAuth()
@Controller('teacher-subjects')
export class TeacherSubjectsController {
  constructor(private readonly teacherSubjectsService: TeacherSubjectsService) {}

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_ACADEMIC_YEARS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Assign a subject to a teacher' })
  @ApiResponse({
    status: 201,
    description: 'Teacher-Subject assignment created successfully',
    type: TeacherSubjectWithRelations,
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'Teacher or Subject not found' })
  @ApiResponse({ status: 409, description: 'Assignment already exists' })
  async create(
    @Body() createDto: CreateTeacherSubjectDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    return this.teacherSubjectsService.create(createDto, schoolId);
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all teacher-subject assignments with filtering' })
  @ApiResponse({
    status: 200,
    description: 'Teacher-Subject assignments retrieved successfully',
    type: PaginatedTeacherSubjectsResponse,
  })
  async findAll(
    @Query() query: QueryTeacherSubjectsDto,
    @Req() req: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedTeacherSubjectsResponse> {
    // Fix boolean parameters
    if (req.query.includeDeleted === 'false') {
      query.includeDeleted = false;
    } else if (req.query.includeDeleted === 'true') {
      query.includeDeleted = true;
    }

    if (req.query.isActive === 'false') {
      query.isActive = false;
    } else if (req.query.isActive === 'true') {
      query.isActive = true;
    }

    return this.teacherSubjectsService.findAll(query, schoolId);
  }

  @Get('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get teacher-subject assignments for the authenticated teacher' })
  @ApiResponse({
    status: 200,
    description: 'Teacher subject assignments retrieved successfully',
    type: [TeacherSubjectWithRelations],
  })
  async getMyTeacherSubjects(
    @CurrentUser('id') teacherId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherSubjectWithRelations[]> {
    return this.teacherSubjectsService.getMyTeacherSubjects(teacherId, schoolId);
  }

  @Get('teacher/:teacherId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all subjects for a specific teacher' })
  @ApiResponse({
    status: 200,
    description: 'Teacher subjects retrieved successfully',
  })
  async getTeacherSubjects(
    @Param('teacherId') teacherId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<any[]> {
    return this.teacherSubjectsService.getTeacherSubjects(teacherId, schoolId);
  }

  @Get('subject/:subjectId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all teachers for a specific subject' })
  @ApiResponse({
    status: 200,
    description: 'Subject teachers retrieved successfully',
  })
  async getSubjectTeachers(
    @Param('subjectId') subjectId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<any[]> {
    return this.teacherSubjectsService.getSubjectTeachers(subjectId, schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a teacher-subject assignment by ID' })
  @ApiResponse({
    status: 200,
    description: 'Teacher-Subject assignment retrieved successfully',
    type: TeacherSubjectWithRelations,
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    return this.teacherSubjectsService.findOne(id, schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update a teacher-subject assignment' })
  @ApiResponse({
    status: 200,
    description: 'Teacher-Subject assignment updated successfully',
    type: TeacherSubjectWithRelations,
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateTeacherSubjectDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    return this.teacherSubjectsService.update(id, updateDto, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Soft delete a teacher-subject assignment' })
  @ApiResponse({
    status: 200,
    description: 'Teacher-Subject assignment deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  async remove(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<{ message: string }> {
    return this.teacherSubjectsService.remove(id, schoolId);
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['VIEW_TEACHER_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Restore a soft-deleted teacher-subject assignment' })
  @ApiResponse({
    status: 200,
    description: 'Teacher-Subject assignment restored successfully',
    type: TeacherSubjectWithRelations,
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  @ApiResponse({ status: 400, description: 'Assignment is not deleted' })
  async restore(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherSubjectWithRelations> {
    return this.teacherSubjectsService.restore(id, schoolId);
  }
}
