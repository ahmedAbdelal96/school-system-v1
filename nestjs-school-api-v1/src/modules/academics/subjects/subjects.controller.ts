import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool } from '../../platform/auth/decorators';
import { CreateSubjectDto, QuerySubjectsDto, UpdateSubjectDto } from './dto';
import { PaginatedSubjectsResponse, SubjectEntity } from './entities/subject.entity';
import { SubjectsService } from './subjects.service';

@ApiTags('Subjects')
@ApiBearerAuth()
@Controller('subjects')
export class SubjectsController {
  constructor(private readonly subjectsService: SubjectsService) {}

  @Post()
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Create a new subject' })
  @ApiResponse({
    status: 201,
    description: 'Subject created successfully',
    type: SubjectEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'Subject code or name already exists' })
  async create(
    @Body() createSubjectDto: CreateSubjectDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<SubjectEntity> {
    if (schoolId && createSubjectDto.schoolId && createSubjectDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.subjectsService.create({
      ...createSubjectDto,
      schoolId: schoolId ?? createSubjectDto.schoolId,
    });
  }

  @Get()
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get all subjects with pagination and filtering' })
  @ApiResponse({
    status: 200,
    description: 'Subjects retrieved successfully',
    type: PaginatedSubjectsResponse,
  })
  async findAll(
    @Query() query: QuerySubjectsDto,
    @Req() req: any,
  ): Promise<PaginatedSubjectsResponse> {
    // Debug: Print user info
    console.log('🔍 [SubjectsController] User Info:', {
      userId: req.user?.id,
      email: req.user?.email,
      role: req.user?.role,
      schoolId: req.user?.schoolId,
      fullUser: req.user,
    });

    // Fix includeDeleted parameter if it's not working correctly
    if (req.query.includeDeleted === 'false') {
      query.includeDeleted = false;
    } else if (req.query.includeDeleted === 'true') {
      query.includeDeleted = true;
    }

    return this.subjectsService.findAll(query);
  }

  @Get(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get a subject by ID' })
  @ApiResponse({
    status: 200,
    description: 'Subject retrieved successfully',
    type: SubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  async findOne(@Param('id') id: string): Promise<SubjectEntity> {
    return this.subjectsService.findOne(id);
  }

  @Patch(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Update a subject' })
  @ApiResponse({
    status: 200,
    description: 'Subject updated successfully',
    type: SubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @ApiResponse({ status: 409, description: 'Subject code or name already exists' })
  async update(
    @Param('id') id: string,
    @Body() updateSubjectDto: UpdateSubjectDto,
  ): Promise<SubjectEntity> {
    return this.subjectsService.update(id, updateSubjectDto);
  }

  @Delete(':id')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Soft delete a subject' })
  @ApiResponse({
    status: 200,
    description: 'Subject deleted successfully',
    type: SubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @ApiResponse({ status: 400, description: 'Subject is in use and cannot be deleted' })
  async remove(@Param('id') id: string, @Request() req: any): Promise<SubjectEntity> {
    return this.subjectsService.remove(id, req.user.id);
  }

  @Post(':id/restore')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL'] })
  @ApiOperation({ summary: 'Restore a soft-deleted subject' })
  @ApiResponse({
    status: 200,
    description: 'Subject restored successfully',
    type: SubjectEntity,
  })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @ApiResponse({ status: 400, description: 'Subject is not deleted' })
  @ApiResponse({ status: 409, description: 'Subject code or name conflicts with existing subject' })
  async restore(@Param('id') id: string): Promise<SubjectEntity> {
    return this.subjectsService.restore(id);
  }

  @Get(':id/check-access')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Check if user has access to a subject via school' })
  @ApiResponse({
    status: 200,
    description: 'Access check result',
    schema: {
      type: 'object',
      properties: {
        hasAccess: { type: 'boolean', example: true },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  async checkAccess(
    @Param('id') id: string,
    @CurrentSchool() schoolId: string,
  ): Promise<{ hasAccess: boolean }> {
    const hasAccess = await this.subjectsService.checkAccess(id, schoolId);
    return { hasAccess };
  }

  @Get('school/current')
  @Auth({ roles: ['ADMIN', 'PRINCIPAL', 'TEACHER'] })
  @ApiOperation({ summary: 'Get all subjects for current school' })
  @ApiResponse({
    status: 200,
    description: 'Subjects retrieved successfully',
    type: [SubjectEntity],
  })
  async findBySchool(@CurrentSchool() schoolId: string): Promise<SubjectEntity[]> {
    return this.subjectsService.findBySchool(schoolId);
  }
}
