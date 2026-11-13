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
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { GradeLevelsService } from './services/grade-levels.service';
import {
  GradeLevelsQueryService,
  PaginatedGradeLevelsResponse,
} from './services/grade-levels-query.service';
import {
  CreateGradeLevelDto,
  UpdateGradeLevelDto,
  QueryGradeLevelsDto,
  ReorderGradeLevelsDto,
} from './dto';
import { GradeLevelEntity } from './entities/grade-level.entity';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { RoleType } from '@prisma/client';

/**
 * ============================================================================
 * GRADE LEVELS CONTROLLER (Routing Only)
 * ============================================================================
 *
 * **Purpose**: Handle HTTP requests and route to appropriate services
 *
 * **Responsibilities**:
 * - Route requests to services
 * - Apply authentication/authorization (@Auth)
 * - Return responses
 *
 * **Design Pattern**: Thin Controller Pattern
 * - Controller handles routing ONLY
 * - All business logic in services
 * - All validation in DTOs and services
 *
 * **Endpoints** (8 total):
 * - POST   /grade-levels              - Create grade level
 * - GET    /grade-levels              - List with pagination (NEW!)
 * - GET    /grade-levels/:id          - Get single grade level
 * - PATCH  /grade-levels/:id          - Update grade level
 * - DELETE /grade-levels/:id          - Soft delete grade level
 * - PATCH  /grade-levels/:id/restore  - Restore deleted grade level
 * - POST   /grade-levels/reorder      - Reorder grade levels (Changed to POST)
 *
 * ============================================================================
 */

@ApiTags('Grade Levels')
@ApiBearerAuth('JWT-auth')
@Controller('grade-levels')
export class GradeLevelsController {
  constructor(
    private readonly gradeLevelsService: GradeLevelsService,
    private readonly queryService: GradeLevelsQueryService,
  ) {}

  // =========================================================================
  // CREATE ENDPOINTS
  // =========================================================================

  @Post()
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create Grade Level',
    description: 'Create a new grade level for a school',
  })
  @ApiResponse({
    status: 201,
    description: 'Grade level created successfully',
    type: GradeLevelEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid data' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'Code or name already exists' })
  async create(
    @Body() createDto: CreateGradeLevelDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<GradeLevelEntity> {
    if (schoolId && createDto.schoolId && createDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.gradeLevelsService.create({
      ...createDto,
      schoolId: schoolId ?? createDto.schoolId,
    });
  }

  // =========================================================================
  // REORDER ENDPOINT (Before :id routes to prevent conflict)
  // =========================================================================

  @Post('reorder')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Reorder Grade Levels',
    description: 'Reorder grade levels within a school by specifying new display order',
  })
  @ApiBody({ type: ReorderGradeLevelsDto })
  @ApiResponse({ status: 200, description: 'Grade levels reordered successfully' })
  @ApiResponse({ status: 400, description: 'Invalid reorder data' })
  @ApiResponse({ status: 404, description: 'Grade level(s) not found' })
  async reorder(
    @Body() reorderDto: ReorderGradeLevelsDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<{ message: string }> {
    if (schoolId && reorderDto.schoolId && reorderDto.schoolId !== schoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    return this.gradeLevelsService.reorder(schoolId ?? reorderDto.schoolId, reorderDto.items);
  }

  // =========================================================================
  // QUERY ENDPOINTS
  // =========================================================================

  @Get()
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager, RoleType.Teacher],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get All Grade Levels',
    description: 'Get paginated list of grade levels with optional filtering',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Items per page (default: 10, max: 100)',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search in name, nameAr, code',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    description: 'Sort field (displayOrder, name, code, createdAt, stage)',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    type: String,
    description: 'Sort order: asc or desc',
  })
  @ApiQuery({
    name: 'includeDeleted',
    required: false,
    type: Boolean,
    description: 'Include soft-deleted grade levels',
  })
  @ApiResponse({
    status: 200,
    description: 'Grade levels retrieved successfully',
  })
  async findAll(
    @Query() query: QueryGradeLevelsDto,
    @CurrentSchool() schoolId?: string,
  ): Promise<PaginatedGradeLevelsResponse> {
    return this.queryService.findAll({ ...query, schoolId });
  }

  @Get(':id')
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager, RoleType.Teacher],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Grade Level by ID',
    description: 'Get detailed information about a specific grade level',
  })
  @ApiParam({ name: 'id', description: 'Grade Level ID' })
  @ApiResponse({
    status: 200,
    description: 'Grade level retrieved successfully',
    type: GradeLevelEntity,
  })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<GradeLevelEntity> {
    return this.queryService.findOne(id);
  }

  // =========================================================================
  // UPDATE ENDPOINTS
  // =========================================================================

  @Patch(':id')
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update Grade Level',
    description: 'Update grade level information',
  })
  @ApiParam({ name: 'id', description: 'Grade Level ID' })
  @ApiResponse({
    status: 200,
    description: 'Grade level updated successfully',
    type: GradeLevelEntity,
  })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  @ApiResponse({ status: 409, description: 'Code or name already exists' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeLevelDto,
  ): Promise<GradeLevelEntity> {
    return this.gradeLevelsService.update(id, updateDto);
  }

  @Patch(':id/restore')
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Restore Grade Level',
    description: 'Restore a soft-deleted grade level',
  })
  @ApiParam({ name: 'id', description: 'Grade Level ID' })
  @ApiResponse({
    status: 200,
    description: 'Grade level restored successfully',
    type: GradeLevelEntity,
  })
  @ApiResponse({ status: 400, description: 'Grade level is not deleted' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  async restore(@Param('id', ParseUUIDPipe) id: string): Promise<GradeLevelEntity> {
    return this.gradeLevelsService.restore(id);
  }

  // =========================================================================
  // DELETE ENDPOINTS
  // =========================================================================

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Auth({
    roles: [RoleType.Superadmin, RoleType.Admin, RoleType.Manager],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Delete Grade Level',
    description: 'Soft delete a grade level (only if no active classes or students)',
  })
  @ApiParam({ name: 'id', description: 'Grade Level ID' })
  @ApiResponse({ status: 200, description: 'Grade level deleted successfully' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  @ApiResponse({ status: 409, description: 'Grade level has active classes or students' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') currentUserId: string,
  ): Promise<{ message: string }> {
    return this.gradeLevelsService.remove(id, currentUserId);
  }
}
