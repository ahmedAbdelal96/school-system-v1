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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { CreatePermissionDto, UpdatePermissionDto, QueryPermissionsDto } from './dto';
import { PermissionEntity } from './entities/permission.entity';
import { Auth } from '../auth/decorators/auth.decorator';

/**
 * Permissions Controller
 * Controls the creation, retrieval, updating, and deletion of permissions.
 */
@ApiTags('Permissions')
@ApiBearerAuth('JWT-auth')
@Auth({ roles: ['Superadmin', 'ITSupport'] })
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  /**
   * Create a new permission
   * @param createDto - The data for creating the permission
   * @returns The new permission
   */
  @Post()
  //@RequirePermissions('CREATE_PERMISSIONS')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new permission',
    description:
      'Create a new permission with the specified name, name in Arabic, and description.',
  })
  @ApiBody({ type: CreatePermissionDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The permission was created successfully',
    type: PermissionEntity,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'The input data is invalid' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'JWT token is invalid or missing' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Permissions are not enough' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Permission name already exists' })
  async create(@Body() createDto: CreatePermissionDto): Promise<PermissionEntity> {
    return this.permissionsService.create(createDto);
  }

  /**
   * Get all permissions
   * @param query - The query parameters for searching and filtering
   * @returns A list of permissions with pagination data
   */
  @Get()
  //@RequirePermissions('VIEW_PERMISSIONS')
  @ApiOperation({
    summary: 'Get all permissions',
    description:
      'Retrieve a paginated list of permissions with optional search, filtering, and sorting.',
  })
  @ApiQuery({
    name: 'page',
    type: Number,
    required: false,
    description: 'The page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    type: Number,
    required: false,
    description: 'The number of permissions per page (default: 10, max: 100)',
  })
  @ApiQuery({
    name: 'search',
    type: String,
    required: false,
    description:
      'The search term for permission name, name in Arabic, or description (case-insensitive)',
  })
  @ApiQuery({
    name: 'permissionName',
    type: String,
    required: false,
    description: 'Filter by exact permission name',
  })
  @ApiQuery({
    name: 'sortBy',
    type: String,
    required: false,
    enum: ['name', 'nameAr', 'createdAt'],
    description: 'The field to sort by (default: name)',
  })
  @ApiQuery({
    name: 'sortOrder',
    type: String,
    required: false,
    enum: ['asc', 'desc'],
    description: 'The order of the permissions (default: desc)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The permissions were retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: { $ref: '#/components/schemas/PermissionEntity' },
        },
        meta: {
          type: 'object',
          properties: {
            total: { type: 'number', example: 100 },
            page: { type: 'number', example: 1 },
            limit: { type: 'number', example: 10 },
            totalPages: { type: 'number', example: 10 },
            hasNextPage: { type: 'boolean', example: true },
            hasPreviousPage: { type: 'boolean', example: false },
          },
        },
      },
    },
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'The query parameters are invalid' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'JWT token is invalid or missing' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Permissions are not enough' })
  async findAll(@Query() query: QueryPermissionsDto) {
    return this.permissionsService.findAll(query);
  }

  /**
   * Get a single permission by ID
   * @param id - The ID of the permission
   * @returns The requested permission
   */
  @Get(':id')
  //@RequirePermissions('VIEW_PERMISSIONS')
  @ApiOperation({
    summary: 'Get a single permission by ID',
    description: 'Retrieve a single permission using its UUID.',
  })
  @ApiParam({
    name: 'id',
    description: 'The ID of the permission (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The permission was retrieved successfully',
    type: PermissionEntity,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'The UUID is invalid' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'JWT token is invalid or missing' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Permissions are not enough' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'The permission was not found' })
  async findOne(@Param('id') id: string): Promise<PermissionEntity> {
    return this.permissionsService.findOne(id);
  }

  /**
   * Update an existing permission
   * @param id - The ID of the permission
   * @param updateDto - The data for updating the permission
   * @returns The updated permission
   */
  @Patch(':id')
  //@RequirePermissions('UPDATE_PERMISSIONS')
  @ApiOperation({
    summary: 'Update an existing permission',
    description: 'Update an existing permission using its UUID.',
  })
  @ApiParam({
    name: 'id',
    description: 'The ID of the permission (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    format: 'uuid',
  })
  @ApiBody({ type: UpdatePermissionDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The permission was updated successfully',
    type: PermissionEntity,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'The input data or UUID is invalid',
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'JWT token is invalid or missing' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Permissions are not enough' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Permission name already exists' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdatePermissionDto,
  ): Promise<PermissionEntity> {
    return this.permissionsService.update(id, updateDto);
  }

  /**
   * Delete a permission
   * @param id - The ID of the permission
   * @returns A confirmation message
   */
  @Delete(':id')
  //@RequirePermissions('DELETE_PERMISSIONS')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete a permission',
    description: 'Delete a permission permanently using its UUID.',
  })
  @ApiParam({
    name: 'id',
    description: 'The ID of the permission (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The permission was deleted successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Permission deleted successfully' },
      },
    },
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'The UUID is invalid' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'JWT token is invalid or missing' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Permissions are not enough' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'The permission was not found' })
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.permissionsService.remove(id);
  }
}
