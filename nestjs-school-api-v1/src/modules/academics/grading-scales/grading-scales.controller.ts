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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { GradingScalesService } from './services/grading-scales.service';
import { GradingScalesQueryService } from './services/grading-scales-query.service';
import {
  CreateGradingScaleDto,
  UpdateGradingScaleDto,
  CreateGradeItemDto,
  UpdateGradeItemDto,
  QueryGradingScalesDto,
  CalculateGradeDto,
} from './dto';
import {
  GradingScaleEntity,
  GradeItemEntity,
  PaginatedGradingScalesResponse,
  CalculateGradeResponse,
} from './entities/grading-scale.entity';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';

/**
 * ============================================================================
 * GRADING SCALES CONTROLLER (Routing Only)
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
 * ============================================================================
 */

@ApiTags('Grading Scales')
@ApiBearerAuth('JWT-auth')
@Controller('grading-scales')
export class GradingScalesController {
  constructor(
    private readonly gradingScalesService: GradingScalesService,
    private readonly queryService: GradingScalesQueryService,
  ) {}

  private resolveSchoolScope(
    currentSchoolId?: string | null,
    requestedSchoolId?: string | null,
  ): string {
    if (currentSchoolId && requestedSchoolId && currentSchoolId !== requestedSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }

    const effectiveSchoolId = currentSchoolId ?? requestedSchoolId;
    if (!effectiveSchoolId) {
      throw new BadRequestException('schoolId is required');
    }

    return effectiveSchoolId;
  }

  // =========================================================================
  // CREATE ENDPOINTS
  // =========================================================================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Create Grading Scale',
    description: 'Create a new grading scale with grade levels for a school',
  })
  @ApiResponse({
    status: 201,
    description: 'Grading scale created successfully',
    type: GradingScaleEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid data or overlapping score ranges' })
  @ApiResponse({ status: 404, description: 'School not found' })
  async create(
    @Body() createDto: CreateGradingScaleDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradingScaleEntity> {
    return this.gradingScalesService.create({
      ...createDto,
      schoolId: this.resolveSchoolScope(schoolId, createDto.schoolId),
    });
  }

  // =========================================================================
  // QUERY ENDPOINTS
  // =========================================================================

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get All Grading Scales',
    description: 'Get paginated list of grading scales with optional filtering',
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
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search in name' })
  @ApiQuery({
    name: 'isDefault',
    required: false,
    type: Boolean,
    description: 'Filter by default status',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    description: 'Sort field (default: createdAt)',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    type: String,
    description: 'Sort order: asc or desc (default: desc)',
  })
  @ApiResponse({
    status: 200,
    description: 'Grading scales retrieved successfully',
    type: PaginatedGradingScalesResponse,
  })
  async findAll(
    @Query() query: QueryGradingScalesDto,
    @CurrentSchool() schoolId: string,
  ): Promise<PaginatedGradingScalesResponse> {
    return this.queryService.findAll({ ...query, schoolId });
  }

  @Get('default')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Default Grading Scale for Current School',
    description: 'Get the default grading scale for the authenticated tenant school',
  })
  @ApiResponse({
    status: 200,
    description: 'Default grading scale retrieved successfully',
    type: GradingScaleEntity,
  })
  @ApiResponse({ status: 404, description: 'No default grading scale found for this school' })
  async getDefaultForSchool(@CurrentSchool() schoolId: string): Promise<GradingScaleEntity | null> {
    return this.queryService.getDefaultForSchool(schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get Grading Scale by ID',
    description: 'Get detailed information about a specific grading scale',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({
    status: 200,
    description: 'Grading scale retrieved successfully',
    type: GradingScaleEntity,
  })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradingScaleEntity> {
    return this.queryService.findOne(id, schoolId);
  }

  @Post(':id/calculate')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Calculate Grade',
    description: 'Calculate grade for a given score using this grading scale',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({
    status: 200,
    description: 'Grade calculated successfully',
    type: CalculateGradeResponse,
  })
  @ApiResponse({ status: 400, description: 'No matching grade found for score' })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  async calculateGrade(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CalculateGradeDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<CalculateGradeResponse> {
    return this.queryService.calculateGrade(id, dto, schoolId);
  }

  // =========================================================================
  // UPDATE ENDPOINTS
  // =========================================================================

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update Grading Scale',
    description: 'Update grading scale information (not including grade items)',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({
    status: 200,
    description: 'Grading scale updated successfully',
    type: GradingScaleEntity,
  })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradingScaleDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradingScaleEntity> {
    return this.gradingScalesService.update(id, updateDto, schoolId);
  }

  @Patch(':id/set-default')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Set as Default',
    description: 'Set this grading scale as the default for its school',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({
    status: 200,
    description: 'Grading scale set as default successfully',
    type: GradingScaleEntity,
  })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  async setDefault(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradingScaleEntity> {
    return this.gradingScalesService.setDefault(id, schoolId);
  }

  // =========================================================================
  // DELETE ENDPOINTS
  // =========================================================================

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete Grading Scale',
    description: 'Delete a grading scale (only if not in use)',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({ status: 200, description: 'Grading scale deleted successfully' })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  @ApiResponse({ status: 409, description: 'Grading scale is being used' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<{ message: string }> {
    return this.gradingScalesService.remove(id, schoolId);
  }

  // =========================================================================
  // GRADE ITEM ENDPOINTS
  // =========================================================================

  @Post(':id/grades')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Add Grade Item',
    description: 'Add a new grade level to the grading scale',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiResponse({
    status: 201,
    description: 'Grade item added successfully',
    type: GradeItemEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid data or overlapping score ranges' })
  @ApiResponse({ status: 404, description: 'Grading scale not found' })
  async addGradeItem(
    @Param('id', ParseUUIDPipe) scaleId: string,
    @Body() createDto: CreateGradeItemDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradeItemEntity> {
    return this.gradingScalesService.addGradeItem(scaleId, createDto, schoolId);
  }

  @Patch(':id/grades/:gradeId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Update Grade Item',
    description: 'Update a grade level in the grading scale',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiParam({ name: 'gradeId', description: 'Grade Item ID' })
  @ApiResponse({
    status: 200,
    description: 'Grade item updated successfully',
    type: GradeItemEntity,
  })
  @ApiResponse({ status: 400, description: 'Invalid data or overlapping score ranges' })
  @ApiResponse({ status: 404, description: 'Grade item not found' })
  async updateGradeItem(
    @Param('id', ParseUUIDPipe) scaleId: string,
    @Param('gradeId', ParseUUIDPipe) gradeId: string,
    @Body() updateDto: UpdateGradeItemDto,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<GradeItemEntity> {
    return this.gradingScalesService.updateGradeItem(scaleId, gradeId, updateDto, schoolId);
  }

  @Delete(':id/grades/:gradeId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove Grade Item',
    description: 'Remove a grade level from the grading scale',
  })
  @ApiParam({ name: 'id', description: 'Grading Scale ID' })
  @ApiParam({ name: 'gradeId', description: 'Grade Item ID' })
  @ApiResponse({ status: 200, description: 'Grade item removed successfully' })
  @ApiResponse({ status: 404, description: 'Grade item not found' })
  async removeGradeItem(
    @Param('id', ParseUUIDPipe) scaleId: string,
    @Param('gradeId', ParseUUIDPipe) gradeId: string,
    @CurrentSchool() schoolId?: string | null,
  ): Promise<{ message: string }> {
    return this.gradingScalesService.removeGradeItem(scaleId, gradeId, schoolId);
  }
}
