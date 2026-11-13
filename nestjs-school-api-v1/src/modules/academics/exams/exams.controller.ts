import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { ExamService } from './services/exam.service';
import { ExamQueryService } from './services/exam-query.service';
import { ExamResultService } from './services/exam-result.service';
import { ExamStatisticsService } from './services/exam-statistics.service';
import {
  CreateExamDto,
  UpdateExamDto,
  QueryExamsDto,
  RecordExamResultsDto,
  RecordSingleResultDto,
} from './dto';
import { ExamEntity, ExamResultEntity, BulkExamResultsEntity } from './entities';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';

@ApiTags('Exams')
@ApiBearerAuth('JWT-auth')
@Controller('exams')
export class ExamsController {
  constructor(
    private readonly examService: ExamService,
    private readonly queryService: ExamQueryService,
    private readonly resultService: ExamResultService,
    private readonly statisticsService: ExamStatisticsService,
  ) {}

  // ==================== CRUD Operations ====================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new exam' })
  @ApiResponse({ status: 201, type: ExamEntity })
  create(
    @Body() createDto: CreateExamDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<ExamEntity> {
    return this.examService.create(createDto, userId, schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update exam' })
  @ApiResponse({ status: 200, type: ExamEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateExamDto,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamEntity> {
    return this.examService.update(id, updateDto, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete exam' })
  @ApiResponse({ status: 200, description: 'Exam deleted successfully' })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<{ message: string }> {
    return this.examService.remove(id, schoolId);
  }

  // ==================== Teacher Scoped Operations ====================

  @Post('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new exam for the authenticated teacher' })
  @ApiResponse({ status: 201, type: ExamEntity })
  createTeacherExam(
    @Body() createDto: CreateExamDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ExamEntity> {
    return this.examService.createForTeacher(createDto, teacherUserId, schoolId as string);
  }

  @Patch('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update a teacher-owned exam' })
  @ApiResponse({ status: 200, type: ExamEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  updateTeacherExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateExamDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ExamEntity> {
    return this.examService.updateForTeacher(id, updateDto, teacherUserId, schoolId);
  }

  @Get('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get exams assigned to the authenticated teacher' })
  @ApiResponse({ status: 200, description: 'Teacher exams retrieved successfully' })
  findTeacherAll(
    @Query() query: QueryExamsDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.queryService.findTeacherAll(query, teacherUserId, schoolId);
  }

  @Get('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a teacher-owned exam by ID' })
  @ApiResponse({ status: 200, type: ExamEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  findTeacherOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ExamEntity> {
    return this.queryService.findTeacherOne(id, teacherUserId, schoolId);
  }

  @Get('teacher/me/:id/statistics')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get teacher-owned exam statistics' })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  getTeacherExamStatistics(
    @Param('id', ParseUUIDPipe) examId: string,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ) {
    return this.queryService
      .findTeacherOne(examId, teacherUserId, schoolId)
      .then(() => this.statisticsService.getExamStatistics(examId, schoolId));
  }

  @Get('teacher/me/:id/results')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get teacher-owned exam results' })
  @ApiResponse({ status: 200, type: [ExamResultEntity] })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  getTeacherExamResults(
    @Param('id', ParseUUIDPipe) examId: string,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ExamResultEntity[]> {
    return this.queryService
      .findTeacherOne(examId, teacherUserId, schoolId)
      .then(() => this.resultService.getExamResults(examId, schoolId));
  }

  @Post('teacher/me/:id/results/bulk')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Record teacher-owned exam results in bulk' })
  @ApiResponse({ status: 201, type: BulkExamResultsEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  recordTeacherBulkResults(
    @Param('id', ParseUUIDPipe) examId: string,
    @Body() dto: RecordExamResultsDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<BulkExamResultsEntity> {
    return this.queryService
      .findTeacherOne(examId, teacherUserId, schoolId)
      .then(() => this.resultService.recordBulkResults(examId, dto, schoolId));
  }

  @Post('teacher/me/:id/results/single')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Record a single teacher-owned exam result' })
  @ApiResponse({ status: 201, type: ExamResultEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  recordTeacherSingleResult(
    @Param('id', ParseUUIDPipe) examId: string,
    @Body() dto: RecordSingleResultDto,
    @CurrentUser('id') teacherUserId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<ExamResultEntity> {
    return this.queryService
      .findTeacherOne(examId, teacherUserId, schoolId)
      .then(() => this.resultService.recordSingleResult(examId, dto, schoolId));
  }

  // ==================== Query Operations ====================

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all exams with pagination and filtering' })
  @ApiResponse({ status: 200, description: 'Exams list retrieved successfully' })
  findAll(@Query() query: QueryExamsDto, @CurrentUser('schoolId') schoolId?: string) {
    return this.queryService.findAll(query, schoolId);
  }

  @Get('upcoming/class/:classId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get upcoming exams by class' })
  @ApiResponse({ status: 200, type: [ExamEntity] })
  @ApiParam({ name: 'classId', description: 'Class ID' })
  getUpcomingByClass(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamEntity[]> {
    return this.queryService.getUpcomingByClass(classId, schoolId);
  }

  @Get('upcoming/student/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get upcoming exams by student' })
  @ApiResponse({ status: 200, type: [ExamEntity] })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  getUpcomingByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamEntity[]> {
    return this.queryService.getUpcomingByStudent(studentId, schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get exam by ID' })
  @ApiResponse({ status: 200, type: ExamEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamEntity> {
    return this.queryService.findOne(id, schoolId);
  }

  // ==================== Result Operations ====================

  @Post(':id/results/single')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Record single student result' })
  @ApiResponse({ status: 201, type: ExamResultEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  recordSingleResult(
    @Param('id', ParseUUIDPipe) examId: string,
    @Body() dto: RecordSingleResultDto,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamResultEntity> {
    return this.resultService.recordSingleResult(examId, dto, schoolId);
  }

  @Post(':id/results/bulk')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Record bulk student results' })
  @ApiResponse({ status: 201, type: BulkExamResultsEntity })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  recordBulkResults(
    @Param('id', ParseUUIDPipe) examId: string,
    @Body() dto: RecordExamResultsDto,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<BulkExamResultsEntity> {
    return this.resultService.recordBulkResults(examId, dto, schoolId);
  }

  @Get(':id/results')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get exam results' })
  @ApiResponse({ status: 200, type: [ExamResultEntity] })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  getExamResults(
    @Param('id', ParseUUIDPipe) examId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<ExamResultEntity[]> {
    return this.resultService.getExamResults(examId, schoolId);
  }

  // ==================== Statistics Operations ====================

  @Get(':id/statistics')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get exam statistics' })
  @ApiResponse({ status: 200, description: 'Exam statistics retrieved successfully' })
  @ApiParam({ name: 'id', description: 'Exam ID' })
  getExamStatistics(
    @Param('id', ParseUUIDPipe) examId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ) {
    return this.statisticsService.getExamStatistics(examId, schoolId);
  }
}
