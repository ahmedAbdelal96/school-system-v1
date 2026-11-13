import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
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
import { RolesService } from './roles.service';
import { CreateRoleDto, UpdateRoleDto, QueryRolesDto } from './dto';
import { RoleEntity } from './entities/role.entity';
import { Auth } from '../auth/decorators/auth.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { CurrentUser } from '../auth/decorators';
//import { RequirePermissions } from '../auth/decorators/permissions.decorator';

/**
 * Roles Controller
 * Contains all the operations related to managing roles
 */
@ApiTags('Roles')
@ApiBearerAuth('JWT-auth')
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  /**
   * Create a new role
   * @param createDto - The data for creating the role
   * @returns The new role
   */
  @Post()
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  //@RequirePermissions('CREATE_ROLES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new role',
    description: 'Creates a new role with the specified name, description, and system status.',
  })
  @ApiBody({ type: CreateRoleDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Role created successfully',
    type: RoleEntity,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or missing JWT token' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Insufficient permissions' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role name already exists' })
  async create(@Body() createDto: CreateRoleDto): Promise<RoleEntity> {
    return this.rolesService.create(createDto);
  }

  /**
   * Get all roles with filtering and sorting
   * @param query - The query parameters for searching and filtering
   * @returns A list of roles with pagination data
   */
  @Get()
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  //@RequirePermissions('VIEW_ROLES')
  @ApiOperation({
    summary: 'Get all roles',
    description:
      'Retrieves a paginated list of roles with optional search, filtering, and sorting. Excludes soft-deleted roles by default.',
  })
  @ApiQuery({
    name: 'page',
    type: Number,
    required: false,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    type: Number,
    required: false,
    description: 'Number of roles per page (default: 10, max: 100)',
  })
  @ApiQuery({
    name: 'search',
    type: String,
    required: false,
    description: 'Search term for role name or description (case-insensitive)',
  })
  @ApiQuery({
    name: 'roleName',
    type: String,
    required: false,
    description: 'Filter by exact role name',
  })
  @ApiQuery({
    name: 'sortBy',
    type: String,
    required: false,
    enum: ['name', 'isSystem', 'isDeleted', 'createdAt'],
    description: 'Field to sort by (default: isSystem)',
  })
  @ApiQuery({
    name: 'sortOrder',
    type: String,
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order (default: desc)',
  })
  @ApiQuery({
    name: 'showDeleted',
    type: Boolean,
    required: false,
    description: 'Include soft-deleted roles (default: false)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Roles retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: { $ref: '#/components/schemas/RoleEntity' },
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
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid query parameters' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or missing JWT token' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Insufficient permissions' })
  async findAll(@Query() query: QueryRolesDto, @CurrentUser() user: UserEntity) {
    return this.rolesService.findAll(query, user);
  }

  /**
   * Get a single role by ID
   * @param id - The ID of the role
   * @returns The requested role
   */
  @Get(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'] })
  //@RequirePermissions('VIEW_ROLES')
  @ApiOperation({
    summary: 'Get a role by ID',
    description: 'Retrieves a single role by its UUID. Excludes soft-deleted roles.',
  })
  @ApiParam({
    name: 'id',
    description: 'Role UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Role retrieved successfully',
    type: RoleEntity,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid UUID format' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or missing JWT token' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Insufficient permissions' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found or soft-deleted' })
  async findOne(@Param('id') id: string): Promise<RoleEntity> {
    return this.rolesService.findOne(id);
  }

  /**
   * Update an existing role
   * @param id - The ID of the role
   * @param updateDto - The data for updating the role
   * @returns The updated role
   */
  @Patch(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  //@RequirePermissions('UPDATE_ROLES')
  @ApiOperation({
    summary: 'Update a role',
    description: 'Updates an existing role by its UUID. Excludes soft-deleted roles.',
  })
  @ApiParam({
    name: 'id',
    description: 'Role UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiBody({ type: UpdateRoleDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Role updated successfully',
    type: RoleEntity,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data or UUID format' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or missing JWT token' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Insufficient permissions' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found or soft-deleted' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role name already exists' })
  async update(@Param('id') id: string, @Body() updateDto: UpdateRoleDto): Promise<RoleEntity> {
    return this.rolesService.update(id, updateDto);
  }

  /**
   * Soft-delete a role
   * @param id - The ID of the role
   * @returns A confirmation message
   */
  @Delete(':id')
  @Auth({ roles: ['Superadmin', 'ITSupport'] })
  //@RequirePermissions('DELETE_ROLES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Soft-delete a role',
    description:
      'Soft-deletes a role by its UUID, marking it as deleted without removing it from the database.',
  })
  @ApiParam({
    name: 'id',
    description: 'Role UUID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Role soft-deleted successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Role soft-deleted successfully' },
      },
    },
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid UUID format' })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid or missing JWT token' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: 'Insufficient permissions' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Role not found or already soft-deleted',
  })
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.rolesService.remove(id);
  }
}
