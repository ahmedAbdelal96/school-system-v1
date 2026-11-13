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
  ParseIntPipe,
  ParseBoolPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { SubjectMaterialService } from './services/subject-material.service';
import { SubjectMaterialQueryService } from './services/subject-material-query.service';
import { SubjectMaterialBulkService } from './services/subject-material-bulk.service';
import { SubjectMaterialStatisticsService } from './services/subject-material-statistics.service';
import {
  CreateSubjectMaterialDto,
  UpdateSubjectMaterialDto,
  QuerySubjectMaterialsDto,
  BulkCreateSubjectMaterialsDto,
} from './dto';
import {
  SubjectMaterialEntity,
  SubjectMaterialsListResponse,
  SubjectMaterialStatsEntity,
} from './entities';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { Auth } from '../../platform/auth/decorators/auth.decorator';

/**
 * Subject Materials Controller
 * Manages educational materials (PDFs, videos, links, documents, images) for subjects
 *
 * Features:
 * - CRUD operations for materials
 * - Teacher-specific material management
 * - Class-based material viewing for students
 * - Bulk operations (create, delete, visibility toggle)
 * - Analytics (top viewed/downloaded)
 * - Statistics (school, teacher, subject)
 * - Download tracking
 */
@ApiTags('Subject Materials Management')
@Controller('subject-materials')
@Auth() // All routes require authentication
export class SubjectMaterialsController {
  constructor(
    private readonly materialService: SubjectMaterialService,
    private readonly queryService: SubjectMaterialQueryService,
    private readonly bulkService: SubjectMaterialBulkService,
    private readonly statsService: SubjectMaterialStatisticsService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  /**
   * Create a new subject material
   * Only teachers can create materials for subjects they teach
   */
  @Post()
  @ApiOperation({
    summary: 'Create a new subject material',
    description:
      'Teachers can upload materials (PDFs, videos, documents, images) or share links for their subjects. ' +
      'Teacher must be assigned to the subject to create materials.',
  })
  @ApiResponse({
    status: 201,
    type: SubjectMaterialEntity,
    description: 'Subject material created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Invalid data or file type mismatch',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Teacher not assigned to this subject',
  })
  @ApiResponse({
    status: 404,
    description: 'Subject not found',
  })
  create(
    @Body() createDto: CreateSubjectMaterialDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<SubjectMaterialEntity> {
    return this.materialService.create(createDto, userId, schoolId);
  }

  /**
   * Get all subject materials with pagination and filtering
   */
  @Get()
  @ApiOperation({
    summary: 'Get all subject materials with pagination and filtering',
    description: 'Retrieve subject materials with advanced filtering options',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialsListResponse,
    description: 'Paginated list of subject materials',
  })
  @ApiQuery({
    name: 'subjectId',
    required: false,
    description: 'Filter by subject ID',
  })
  @ApiQuery({
    name: 'teacherId',
    required: false,
    description: 'Filter by teacher ID',
  })
  @ApiQuery({
    name: 'materialType',
    required: false,
    description: 'Filter by material type (Link, PDF, Image, Video, Document)',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in title and description',
  })
  @ApiQuery({
    name: 'isVisible',
    required: false,
    description: 'Filter by visibility',
  })
  @ApiQuery({
    name: 'uploadedFrom',
    required: false,
    description: 'Filter by upload date from (ISO format)',
  })
  @ApiQuery({
    name: 'uploadedTo',
    required: false,
    description: 'Filter by upload date to (ISO format)',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    description: 'Sort field (uploadedAt, viewCount, downloadCount, title)',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    description: 'Sort order (asc/desc)',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page (default: 10)',
  })
  findAll(
    @Query() query: QuerySubjectMaterialsDto,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<SubjectMaterialsListResponse> {
    return this.queryService.findAll(query, schoolId);
  }

  /**
   * Get a single subject material by ID
   * Automatically increments view count
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Get a single subject material by ID',
    description:
      'Retrieve detailed information about a specific subject material. View count is automatically incremented.',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialEntity,
    description: 'Subject material details',
  })
  @ApiResponse({
    status: 404,
    description: 'Subject material not found',
  })
  @ApiParam({ name: 'id', description: 'Subject material ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<SubjectMaterialEntity> {
    return this.queryService.findById(id, schoolId, true);
  }

  /**
   * Update a subject material
   * Only the creator or admins can update
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Update a subject material',
    description:
      'Update material details (title, description, visibility, etc.). Only the creator or admins can update materials.',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialEntity,
    description: 'Subject material updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Can only update own materials',
  })
  @ApiResponse({
    status: 404,
    description: 'Subject material not found',
  })
  @ApiParam({ name: 'id', description: 'Subject material ID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateSubjectMaterialDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<SubjectMaterialEntity> {
    return this.materialService.update(id, updateDto, userId, schoolId);
  }

  /**
   * Delete a subject material (hard delete)
   * Only the creator or admins can delete
   */
  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a subject material',
    description: 'Permanently delete a material. Only the creator or admins can delete materials.',
  })
  @ApiResponse({
    status: 200,
    description: 'Subject material deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Can only delete own materials',
  })
  @ApiResponse({
    status: 404,
    description: 'Subject material not found',
  })
  @ApiParam({ name: 'id', description: 'Subject material ID' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<void> {
    return this.materialService.delete(id, userId, schoolId);
  }

  // =========================================================================
  // TEACHER OPERATIONS
  // =========================================================================

  /**
   * Get materials created by the current teacher
   * Can filter by visibility
   */
  @Get('teacher/my-materials')
  @ApiOperation({
    summary: "Get teacher's own materials",
    description:
      'Retrieve all materials created by the current teacher with pagination. Can filter by visibility.',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialsListResponse,
    description: 'List of teacher materials',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page (default: 10)',
  })
  @ApiQuery({
    name: 'isVisible',
    required: false,
    description: 'Filter by visibility (true/false)',
  })
  myMaterials(
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
    @Query() query?: QuerySubjectMaterialsDto,
  ): Promise<SubjectMaterialsListResponse> {
    return this.queryService.findMyMaterials(userId, schoolId, query);
  }

  /**
   * Bulk create materials (max 100)
   * Only teachers can bulk create
   */
  @Post('bulk')
  @ApiOperation({
    summary: 'Bulk create materials',
    description:
      'Create multiple materials at once (max 100 per batch). Returns results with per-item error reporting.',
  })
  @ApiResponse({
    status: 201,
    description: 'Bulk creation results with created/failed counts and error details',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Exceeds 100 item limit',
  })
  bulkCreate(
    @Body() bulkDto: BulkCreateSubjectMaterialsDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.bulkService.bulkCreate(bulkDto.materials, userId, schoolId);
  }

  // =========================================================================
  // STUDENT OPERATIONS
  // =========================================================================

  /**
   * Get materials for a specific class
   * Students can view materials for their classes
   */
  @Get('class/:classId')
  @ApiOperation({
    summary: 'Get materials for a specific class',
    description:
      'Retrieve all visible materials for subjects taught in a specific class. Used by students to access class materials.',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialsListResponse,
    description: 'List of class materials',
  })
  @ApiParam({ name: 'classId', description: 'Class ID' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page (default: 10)',
  })
  classMaterials(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentUser('schoolId') schoolId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ): Promise<SubjectMaterialsListResponse> {
    return this.queryService.findByClass(classId, schoolId, page, limit);
  }

  // =========================================================================
  // ANALYTICS
  // =========================================================================

  /**
   * Get top viewed materials
   */
  @Get('analytics/top-viewed')
  @ApiOperation({
    summary: 'Get top viewed materials',
    description: 'Retrieve the most viewed materials in the school',
  })
  @ApiResponse({
    status: 200,
    type: [SubjectMaterialEntity],
    description: 'List of top viewed materials',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of results (default: 10, max: 50)',
  })
  topViewed(
    @CurrentUser('schoolId') schoolId: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ): Promise<SubjectMaterialEntity[]> {
    return this.queryService.getTopViewed(schoolId, limit);
  }

  /**
   * Get top downloaded materials
   */
  @Get('analytics/top-downloaded')
  @ApiOperation({
    summary: 'Get top downloaded materials',
    description: 'Retrieve the most downloaded materials in the school',
  })
  @ApiResponse({
    status: 200,
    type: [SubjectMaterialEntity],
    description: 'List of top downloaded materials',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of results (default: 10, max: 50)',
  })
  topDownloaded(
    @CurrentUser('schoolId') schoolId: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ): Promise<SubjectMaterialEntity[]> {
    return this.queryService.getTopDownloaded(schoolId, limit);
  }

  // =========================================================================
  // DOWNLOAD TRACKING
  // =========================================================================

  /**
   * Increment download count
   * Track when a material is downloaded
   */
  @Post(':id/download')
  @ApiOperation({
    summary: 'Increment download count',
    description:
      'Track when a material is downloaded. Call this endpoint when user downloads a file.',
  })
  @ApiResponse({
    status: 200,
    description: 'Download count incremented',
  })
  @ApiParam({ name: 'id', description: 'Subject material ID' })
  incrementDownload(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.queryService.incrementDownloadCount(id);
  }

  // =========================================================================
  // VISIBILITY MANAGEMENT
  // =========================================================================

  /**
   * Toggle material visibility (show/hide)
   * Only owner or admin can toggle
   */
  @Patch(':id/visibility')
  @ApiOperation({
    summary: 'Toggle material visibility',
    description:
      'Show or hide a material from students. Only the creator or admins can toggle visibility.',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialEntity,
    description: 'Visibility toggled successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Can only toggle own materials',
  })
  @ApiResponse({
    status: 404,
    description: 'Subject material not found',
  })
  @ApiParam({ name: 'id', description: 'Subject material ID' })
  toggleVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isVisible', ParseBoolPipe) isVisible: boolean,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ): Promise<SubjectMaterialEntity> {
    return this.materialService.toggleVisibility(id, isVisible, userId, schoolId);
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk delete materials (max 100)
   * Only owner or admin can delete
   */
  @Delete('bulk')
  @ApiOperation({
    summary: 'Bulk delete materials',
    description:
      'Delete multiple materials at once (max 100). Returns results with per-item error reporting.',
  })
  @ApiResponse({
    status: 200,
    description: 'Bulk deletion results with deleted/failed counts and error details',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Exceeds 100 item limit or duplicate IDs',
  })
  bulkDelete(
    @Body('ids') ids: string[],
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.bulkService.bulkDelete(ids, userId, schoolId);
  }

  /**
   * Bulk toggle visibility (max 100)
   * Only owner or admin can toggle
   */
  @Patch('bulk/visibility')
  @ApiOperation({
    summary: 'Bulk toggle visibility',
    description:
      'Show or hide multiple materials at once (max 100). Returns results with per-item error reporting.',
  })
  @ApiResponse({
    status: 200,
    description: 'Bulk update results with updated/failed counts and error details',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Exceeds 100 item limit or duplicate IDs',
  })
  bulkToggleVisibility(
    @Body('ids') ids: string[],
    @Body('isVisible', ParseBoolPipe) isVisible: boolean,
    @CurrentUser('id') userId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.bulkService.bulkToggleVisibility(ids, isVisible, userId, schoolId);
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get comprehensive school-wide statistics
   */
  @Get('statistics/school')
  @ApiOperation({
    summary: 'Get school-wide material statistics',
    description:
      'Retrieve comprehensive statistics about all materials in the school (total, by type, recent uploads, etc.)',
  })
  @ApiResponse({
    status: 200,
    type: SubjectMaterialStatsEntity,
    description: 'School materials statistics',
  })
  getSchoolStats(@CurrentUser('schoolId') schoolId: string): Promise<SubjectMaterialStatsEntity> {
    return this.statsService.getSchoolStats(schoolId);
  }

  /**
   * Get teacher-specific statistics
   */
  @Get('statistics/teacher/:teacherId')
  @ApiOperation({
    summary: 'Get teacher material statistics',
    description: 'Retrieve statistics for materials created by a specific teacher',
  })
  @ApiResponse({
    status: 200,
    description: 'Teacher materials statistics',
  })
  @ApiParam({ name: 'teacherId', description: 'Teacher ID' })
  getTeacherStats(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.statsService.getTeacherStats(teacherId, schoolId);
  }

  /**
   * Get subject-specific statistics
   */
  @Get('statistics/subject/:subjectId')
  @ApiOperation({
    summary: 'Get subject material statistics',
    description: 'Retrieve statistics for materials in a specific subject',
  })
  @ApiResponse({
    status: 200,
    description: 'Subject materials statistics',
  })
  @ApiParam({ name: 'subjectId', description: 'Subject ID' })
  getSubjectStats(
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @CurrentUser('schoolId') schoolId: string,
  ) {
    return this.statsService.getSubjectStats(subjectId, schoolId);
  }
}
