import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { ClassService } from '../classes/services/class.service';
import {
  BulkAssignSubjectsDto,
  CreateClassSubjectDto,
  QueryClassSubjectsDto,
  UpdateClassSubjectDto,
} from './dto';
import {
  BulkAssignResultEntity,
  ClassSubjectEntity,
  ClassSubjectWithRelationsEntity,
  PaginatedClassSubjectsResponse,
} from './entities/class-subject.entity';
import { ClassWithRelationsEntity } from '../classes/entities/class.entity';
import { ClassSubjectsService } from './class-subjects.service';

@ApiTags('Class Subjects')
@ApiBearerAuth()
@Controller('class-subjects')
export class ClassSubjectsController {
  constructor(
    private readonly classSubjectsService: ClassSubjectsService,
    private readonly classesService: ClassService,
  ) {}

  /**
   * @desc Assign a subject (with teacher) to a class
   * @param createClassSubjectDto - The data for assigning the subject
   * @returns The assigned subject
   */
  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Assign a subject (with teacher) to a class' })
  @ApiResponse({
    status: 201,
    description: 'Subject assigned successfully',
    type: ClassSubjectWithRelationsEntity,
  })
  @ApiResponse({ status: 404, description: 'Class, subject, or teacher not found' })
  @ApiResponse({ status: 409, description: 'Subject already assigned to this class' })
  async create(
    @Body() createClassSubjectDto: CreateClassSubjectDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity> {
    return this.classSubjectsService.create(createClassSubjectDto, schoolId);
  }

  /**
   * @desc Bulk assign multiple subjects to a class
   * @param bulkAssignDto - The data for bulk assigning the subjects
   * @returns The bulk assigned subjects
   */
  @Post('bulk-assign')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Bulk assign multiple subjects to a class' })
  @ApiResponse({
    status: 201,
    description: 'Subjects assigned successfully',
    type: BulkAssignResultEntity,
  })
  @ApiResponse({ status: 404, description: 'Class or school not found' })
  async bulkAssign(
    @Body() bulkAssignDto: BulkAssignSubjectsDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<BulkAssignResultEntity> {
    return this.classSubjectsService.bulkAssign(bulkAssignDto, schoolId);
  }

  /**
   * @desc Get all class subjects with filtering and pagination
   * @param query - The query parameters
   * @returns The list of class subjects
   */
  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all class subjects with filtering and pagination' })
  @ApiResponse({
    status: 200,
    description: 'Class subjects retrieved successfully',
    type: PaginatedClassSubjectsResponse,
  })
  async findAll(
    @Query() query: QueryClassSubjectsDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedClassSubjectsResponse> {
    return this.classSubjectsService.findAll(query, schoolId);
  }

  @Get('teacher/me/classes')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get classes assigned to the authenticated teacher' })
  @ApiResponse({
    status: 200,
    description: 'Teacher classes retrieved successfully',
    type: [ClassWithRelationsEntity],
  })
  async getMyTeacherClasses(
    @CurrentUser('id') teacherId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassWithRelationsEntity[]> {
    return this.classesService.findTeacherClasses(teacherId, schoolId!);
  }

  /**
   * @desc Get a class subject by ID
   * @param id - The ID of the class subject
   * @returns The class subject
   */
  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a class subject by ID' })
  @ApiResponse({
    status: 200,
    description: 'Class subject retrieved successfully',
    type: ClassSubjectWithRelationsEntity,
  })
  @ApiResponse({ status: 404, description: 'Class subject not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ): Promise<ClassSubjectWithRelationsEntity> {
    return this.classSubjectsService.findOne(id, user);
  }

  /**
   * @desc Update teacher assignment for a class subject
   * @param id - The ID of the class subject
   * @param updateClassSubjectDto - The data for updating the teacher assignment
   * @returns The updated class subject
   */
  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update teacher assignment for a class subject' })
  @ApiResponse({
    status: 200,
    description: 'Teacher assignment updated successfully',
    type: ClassSubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Class subject or teacher not found' })
  async update(
    @Param('id') id: string,
    @Body() updateClassSubjectDto: UpdateClassSubjectDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectEntity> {
    return this.classSubjectsService.update(id, updateClassSubjectDto, schoolId);
  }

  /**
   * @desc Remove a subject from a class
   * @param id - The ID of the class subject
   * @returns The removed class subject
   */
  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Remove a subject from a class' })
  @ApiResponse({
    status: 200,
    description: 'Subject removed from class successfully',
    type: ClassSubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Class subject not found' })
  async remove(
    @Param('id') id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectEntity> {
    return this.classSubjectsService.remove(id, schoolId);
  }

  /**
   * @desc Get all subjects assigned to a class
   * @param classId - The ID of the class
   * @returns The list of subjects assigned to the class
   */
  @Get('class/:classId/subjects')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all subjects assigned to a class' })
  @ApiResponse({
    status: 200,
    description: 'Subjects retrieved successfully',
    type: [ClassSubjectWithRelationsEntity],
  })
  async getSubjectsForClass(
    @Param('classId') classId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    return this.classSubjectsService.getSubjectsForClass(classId, schoolId);
  }

  /**
   * @desc Get all classes where a subject is taught
   * @param subjectId - The ID of the subject
   * @returns The list of classes where the subject is taught
   */
  @Get('subject/:subjectId/classes')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all classes where a subject is taught' })
  @ApiResponse({
    status: 200,
    description: 'Classes retrieved successfully',
    type: [ClassSubjectWithRelationsEntity],
  })
  async getClassesForSubject(
    @Param('subjectId') subjectId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    return this.classSubjectsService.getClassesForSubject(subjectId, schoolId);
  }

  /**
   * @desc Get all classes taught by a teacher
   * @param teacherId - The ID of the teacher
   * @returns The list of classes taught by the teacher
   */
  @Get('teacher/:teacherId/classes')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all classes taught by a teacher' })
  @ApiResponse({
    status: 200,
    description: 'Classes retrieved successfully',
    type: [ClassSubjectWithRelationsEntity],
  })
  async getClassesForTeacher(
    @Param('teacherId') teacherId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ClassSubjectWithRelationsEntity[]> {
    return this.classSubjectsService.getClassesForTeacher(teacherId, schoolId);
  }

  /**
   * @desc Check if teacher teaches a specific subject in a class
   * @param teacherId - The ID of the teacher
   * @param classId - The ID of the class
   * @param subjectId - The ID of the subject
   * @returns The result of the check
   */
  @Get('teacher/:teacherId/class/:classId/subject/:subjectId/teaches')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    //permissions: ['CREATE_CLASS_SUBJECTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Check if teacher teaches a specific subject in a class' })
  @ApiResponse({
    status: 200,
    description: 'Check result',
    schema: {
      type: 'object',
      properties: {
        teaches: { type: 'boolean', example: true },
      },
    },
  })
  async teacherTeachesSubject(
    @Param('teacherId') teacherId: string,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<{ teaches: boolean }> {
    const teaches = await this.classSubjectsService.teacherTeachesSubject(
      teacherId,
      classId,
      subjectId,
      schoolId,
    );
    return { teaches };
  }
}
