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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { TeacherNotesService } from './teacher-notes.service';
import { CreateTeacherNoteDto, UpdateTeacherNoteDto, QueryTeacherNotesDto } from './dto';
import { TeacherNoteEntity, TeacherNotesListResponse, TeacherNoteStatsEntity } from './entities';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';

@ApiTags('Teacher Notes Management')
@Controller('teacher-notes')
export class TeacherNotesController {
  constructor(private readonly teacherNotesService: TeacherNotesService) {}

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create a new teacher note',
    description: 'Teachers can create notes about students for tracking progress and concerns',
  })
  @ApiResponse({
    status: 201,
    type: TeacherNoteEntity,
    description: 'Teacher note created successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only teachers or school admins can create notes',
  })
  @ApiResponse({
    status: 404,
    description: 'Student not found',
  })
  create(
    @Body() createTeacherNoteDto: CreateTeacherNoteDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherNoteEntity> {
    return this.teacherNotesService.create(createTeacherNoteDto, userId, schoolId);
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get all teacher notes with pagination and filtering',
    description: 'Retrieve teacher notes with advanced filtering options',
  })
  @ApiResponse({
    status: 200,
    type: TeacherNotesListResponse,
    description: 'Paginated list of teacher notes',
  })
  @ApiQuery({ name: 'studentId', required: false, description: 'Filter by student ID' })
  @ApiQuery({ name: 'teacherId', required: false, description: 'Filter by teacher ID' })
  @ApiQuery({ name: 'isPrivate', required: false, description: 'Filter by privacy level' })
  @ApiQuery({ name: 'search', required: false, description: 'Search in note content' })
  @ApiQuery({ name: 'dateFrom', required: false, description: 'Filter by date from' })
  @ApiQuery({ name: 'dateTo', required: false, description: 'Filter by date to' })
  @ApiQuery({ name: 'sortBy', required: false, description: 'Sort field' })
  @ApiQuery({ name: 'sortOrder', required: false, description: 'Sort order (asc/desc)' })
  findAll(
    @Query() query: QueryTeacherNotesDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherNotesListResponse> {
    return this.teacherNotesService.findAll(query, schoolId);
  }

  @Get('stats')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get teacher notes statistics',
    description: 'Retrieve comprehensive statistics about teacher notes',
  })
  @ApiResponse({
    status: 200,
    type: TeacherNoteStatsEntity,
    description: 'Teacher notes statistics',
  })
  getStats(@CurrentSchool() schoolId?: string): Promise<TeacherNoteStatsEntity> {
    return this.teacherNotesService.getStats(schoolId);
  }

  @Get('student/:studentId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get all notes for a specific student',
    description:
      'Retrieve all teacher notes for a student. Parents see public notes, teachers and admins see all notes.',
  })
  @ApiResponse({
    status: 200,
    type: [TeacherNoteEntity],
    description: 'List of notes for the student',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - No access to student notes',
  })
  @ApiParam({ name: 'studentId', description: 'Student ID' })
  getStudentNotes(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherNoteEntity[]> {
    return this.teacherNotesService.getStudentNotes(studentId, userId, schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get a single teacher note by ID',
    description: 'Retrieve detailed information about a specific teacher note',
  })
  @ApiResponse({
    status: 200,
    type: TeacherNoteEntity,
    description: 'Teacher note details',
  })
  @ApiResponse({
    status: 404,
    description: 'Teacher note not found',
  })
  @ApiParam({ name: 'id', description: 'Teacher note ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherNoteEntity> {
    return this.teacherNotesService.findOne(id, schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update a teacher note',
    description: 'Update note content. Only the creator or admins can update notes.',
  })
  @ApiResponse({
    status: 200,
    type: TeacherNoteEntity,
    description: 'Teacher note updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Can only update own notes',
  })
  @ApiResponse({
    status: 404,
    description: 'Teacher note not found',
  })
  @ApiParam({ name: 'id', description: 'Teacher note ID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateTeacherNoteDto: UpdateTeacherNoteDto,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<TeacherNoteEntity> {
    return this.teacherNotesService.update(id, updateTeacherNoteDto, userId, schoolId);
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Delete a teacher note',
    description: 'Delete a note. Only the creator or admins can delete notes.',
  })
  @ApiResponse({
    status: 200,
    description: 'Teacher note deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Can only delete own notes',
  })
  @ApiResponse({
    status: 404,
    description: 'Teacher note not found',
  })
  @ApiParam({ name: 'id', description: 'Teacher note ID' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId?: string,
  ): Promise<void> {
    return this.teacherNotesService.remove(id, userId, schoolId);
  }
}
