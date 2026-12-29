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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { UploadFileInterceptor } from '../../operations/uploads/upload-file.interceptor';
import { HomeworkService } from './services/homework.service';
import { HomeworkQueryService } from './services/homework-query.service';
import { HomeworkSubmissionService } from './services/homework-submission.service';
import { HomeworkGradingService, BulkGradeResult } from './services/homework-grading.service';
import {
  CreateHomeworkDto,
  UpdateHomeworkDto,
  QueryHomeworkDto,
  QuerySubmissionDto,
  SubmitHomeworkDto,
  GradeSubmissionDto,
  BulkGradeDto,
} from './dto';
import {
  HomeworkEntity,
  HomeworkSubmissionEntity,
  HomeworkStatsEntity,
  PaginatedHomeworkEntity,
  PaginatedSubmissionEntity,
} from './entities';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { AuthUserContext } from '../../platform/auth/interface/auth-user-context.interface';

@ApiTags('Homework Management')
@Controller('homework')
export class HomeworkController {
  constructor(
    private readonly homeworkService: HomeworkService,
    private readonly queryService: HomeworkQueryService,
    private readonly submissionService: HomeworkSubmissionService,
    private readonly gradingService: HomeworkGradingService,
  ) {}

  // ==================== CRUD Operations ====================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new homework assignment' })
  @ApiResponse({ status: 201, type: HomeworkEntity })
  create(
    @Body() createHomeworkDto: CreateHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.homeworkService.create(createHomeworkDto, userId, schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update homework' })
  @ApiResponse({ status: 200, type: HomeworkEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateHomeworkDto: UpdateHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.homeworkService.update(id, updateHomeworkDto, userId, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete homework' })
  @ApiResponse({ status: 200, description: 'Homework deleted successfully' })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId?: string,
  ): Promise<void> {
    return this.homeworkService.remove(id, userId, schoolId);
  }

  // ==================== Query Operations ====================

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all homework with pagination and filtering' })
  @ApiResponse({ status: 200, type: PaginatedHomeworkEntity })
  findAll(
    @Query() query: QueryHomeworkDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedHomeworkEntity> {
    return this.queryService.findAll(query, schoolId);
  }

  @Get('stats')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get homework statistics' })
  @ApiResponse({ status: 200, type: HomeworkStatsEntity })
  getStats(@CurrentSchool() schoolId?: string): Promise<HomeworkStatsEntity> {
    return this.queryService.getStats(schoolId);
  }

  @Get('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get homework assigned to the authenticated teacher' })
  @ApiResponse({ status: 200, type: PaginatedHomeworkEntity })
  findTeacherHomework(
    @Query() query: QueryHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedHomeworkEntity> {
    return this.queryService.findTeacherHomework(query, userId, schoolId);
  }

  @Get('teacher/me/stats')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get homework statistics for the authenticated teacher' })
  @ApiResponse({ status: 200, type: HomeworkStatsEntity })
  getTeacherStats(
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkStatsEntity> {
    return this.queryService.getTeacherStats(userId, schoolId);
  }

  @Get('teacher/me/ungraded')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get ungraded submissions for the authenticated teacher' })
  @ApiResponse({ status: 200, type: [HomeworkSubmissionEntity] })
  getTeacherUngradedSubmissions(
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity[]> {
    return this.submissionService.getUngraded(userId, schoolId);
  }

  @Post('teacher/me')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create homework for the authenticated teacher' })
  @ApiResponse({ status: 201, type: HomeworkEntity })
  createTeacherHomework(
    @Body() createHomeworkDto: CreateHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.homeworkService.create(createHomeworkDto, userId, schoolId);
  }

  @Post('teacher/me/:id/attachment')
  @Auth({ roles: ['Teacher'], requireSchoolAccess: true })
  @UseInterceptors(UploadFileInterceptor('file'))
  uploadTeacherAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthUserContext,
    @CurrentSchool() schoolId: string,
  ) {
    return this.homeworkService.attachTeacherFile(id, file, user, schoolId);
  }

  @Get('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a single homework owned by the authenticated teacher' })
  @ApiResponse({ status: 200, type: HomeworkEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  findTeacherOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.queryService.findTeacherHomeworkById(id, userId, schoolId);
  }

  @Patch('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update homework owned by the authenticated teacher' })
  @ApiResponse({ status: 200, type: HomeworkEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  updateTeacherHomework(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateHomeworkDto: UpdateHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.homeworkService.update(id, updateHomeworkDto, userId, schoolId);
  }

  @Delete('teacher/me/:id')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete homework owned by the authenticated teacher' })
  @ApiResponse({ status: 200, description: 'Homework deleted successfully' })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  removeTeacherHomework(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<void> {
    return this.homeworkService.remove(id, userId, schoolId);
  }

  @Get('class/:classId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get homework for a specific class' })
  @ApiResponse({ status: 200, type: [HomeworkEntity] })
  @ApiParam({ name: 'classId', description: 'Class ID' })
  findByClass(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity[]> {
    return this.queryService.findByClass(classId, schoolId);
  }

  @Get('student/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get homework for a specific student' })
  @ApiResponse({ status: 200, type: [HomeworkEntity] })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    return this.queryService.findByStudent(studentId, schoolId, user);
  }

  @Get('upcoming/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get upcoming homework for a student' })
  @ApiResponse({ status: 200, type: [HomeworkEntity] })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  getUpcomingHomework(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    return this.queryService.getUpcomingHomework(studentId, schoolId, user);
  }

  @Get('overdue/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get overdue homework for a student' })
  @ApiResponse({ status: 200, type: [HomeworkEntity] })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  getOverdueHomework(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ): Promise<HomeworkEntity[]> {
    return this.queryService.getOverdueHomework(studentId, schoolId, user);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get a single homework by ID' })
  @ApiResponse({ status: 200, type: HomeworkEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkEntity> {
    return this.queryService.findOne(id, schoolId);
  }

  // ==================== Submission Operations ====================

  @Post(':id/submit')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Submit homework (students only)' })
  @ApiResponse({ status: 201, type: HomeworkSubmissionEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  submitHomework(
    @Param('id', ParseUUIDPipe) homeworkId: string,
    @Body() submitDto: SubmitHomeworkDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    return this.submissionService.submit(homeworkId, submitDto, userId, schoolId);
  }

  @Get(':id/submissions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all submissions for a homework (teachers only)' })
  @ApiResponse({ status: 200, type: PaginatedSubmissionEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  getHomeworkSubmissions(
    @Param('id', ParseUUIDPipe) homeworkId: string,
    @Query() query: QuerySubmissionDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedSubmissionEntity> {
    return this.submissionService.getByHomework(homeworkId, query, userId, schoolId);
  }

  @Get('teacher/me/:id/submissions')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get submissions for a homework owned by the authenticated teacher' })
  @ApiResponse({ status: 200, type: PaginatedSubmissionEntity })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  getTeacherHomeworkSubmissions(
    @Param('id', ParseUUIDPipe) homeworkId: string,
    @Query() query: QuerySubmissionDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedSubmissionEntity> {
    return this.submissionService.getByHomework(homeworkId, query, userId, schoolId);
  }

  @Get('submissions/ungraded')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get ungraded submissions for current teacher' })
  @ApiResponse({ status: 200, type: [HomeworkSubmissionEntity] })
  getUngradedSubmissions(
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity[]> {
    return this.submissionService.getUngraded(userId, schoolId);
  }

  @Get('submissions/student/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all submissions by a student' })
  @ApiResponse({ status: 200, type: [HomeworkSubmissionEntity] })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  getStudentSubmissions(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentSchool() schoolId?: string,
    @CurrentUser() user?: AuthUserContext,
  ): Promise<HomeworkSubmissionEntity[]> {
    return this.submissionService.getByStudent(studentId, schoolId, user);
  }

  // ==================== Grading Operations ====================

  @Post('submission/:submissionId/grade')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Grade a homework submission (teachers only)' })
  @ApiResponse({ status: 200, type: HomeworkSubmissionEntity })
  @ApiParam({ name: 'submissionId', description: 'Submission ID' })
  gradeSubmission(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() gradeDto: GradeSubmissionDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    return this.gradingService.grade(submissionId, gradeDto, userId, schoolId);
  }

  @Post('teacher/me/submission/:submissionId/grade')
  @Auth({
    roles: ['Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Grade a homework submission owned by the authenticated teacher' })
  @ApiResponse({ status: 200, type: HomeworkSubmissionEntity })
  @ApiParam({ name: 'submissionId', description: 'Submission ID' })
  gradeTeacherSubmission(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() gradeDto: GradeSubmissionDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    return this.gradingService.grade(submissionId, gradeDto, userId, schoolId);
  }

  @Post(':id/bulk-grade')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Bulk grade multiple submissions' })
  @ApiResponse({ status: 200, description: 'Bulk grading result' })
  @ApiParam({ name: 'id', description: 'Homework ID' })
  bulkGrade(
    @Param('id', ParseUUIDPipe) homeworkId: string,
    @Body() bulkGradeDto: BulkGradeDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<BulkGradeResult> {
    return this.gradingService.bulkGrade(bulkGradeDto, userId, schoolId, homeworkId);
  }

  @Patch('submission/:submissionId/grade')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update grade for a submission' })
  @ApiResponse({ status: 200, type: HomeworkSubmissionEntity })
  @ApiParam({ name: 'submissionId', description: 'Submission ID' })
  updateGrade(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() gradeDto: GradeSubmissionDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    return this.gradingService.updateGrade(submissionId, gradeDto, userId, schoolId);
  }

  @Delete('submission/:submissionId/grade')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Remove grade from a submission' })
  @ApiResponse({ status: 200, type: HomeworkSubmissionEntity })
  @ApiParam({ name: 'submissionId', description: 'Submission ID' })
  removeGrade(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<HomeworkSubmissionEntity> {
    return this.gradingService.removeGrade(submissionId, userId, schoolId);
  }
}
