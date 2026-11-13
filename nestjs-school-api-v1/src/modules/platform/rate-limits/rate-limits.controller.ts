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
import { RateLimitsService } from './rate-limits.service';
import { CreateRateLimitDto, UpdateRateLimitDto, QueryRateLimitsDto } from './dto';
import {
  RateLimitEntity,
  RateLimitStatusEntity,
  PaginatedRateLimitsResponse,
  RateLimitStatsEntity,
} from './entities/rate-limit.entity';
import { Auth } from '../auth/decorators/auth.decorator';

/**
 * Rate Limits Controller
 * Controls the creation, retrieval, updating, and deletion of rate limit policies.
 */
@ApiTags('Rate Limits')
@ApiBearerAuth('JWT-auth')
@Controller('rate-limits')
export class RateLimitsController {
  constructor(private readonly rateLimitsService: RateLimitsService) {}

  /**
   * @desc Create a new rate limit policy
   * @param createDto - The data for creating the rate limit
   * @returns The new rate limit
   */
  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['CREATE_RATE_LIMITS'],
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create New Rate Limit Policy',
    description: 'Create a new rate limiting policy for users, IPs, endpoints, or schools',
  })
  @ApiBody({ type: CreateRateLimitDto })
  @ApiResponse({
    status: 201,
    description: 'Rate limit policy created successfully',
    type: RateLimitEntity,
  })
  @ApiResponse({ status: 400, description: 'Bad Request - Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 409, description: 'Conflict - Rate limit key already exists' })
  async create(@Body() createDto: CreateRateLimitDto): Promise<RateLimitEntity> {
    return this.rateLimitsService.create(createDto);
  }

  /**
   * @desc Get all rate limits with pagination and filtering
   * @param query - The query parameters
   * @returns The list of rate limits
   */
  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['VIEW_RATE_LIMITS'],
  })
  @ApiOperation({
    summary: 'Get Rate Limits List',
    description: 'Get all rate limit policies with pagination, search and filters',
  })
  @ApiQuery({ type: QueryRateLimitsDto })
  @ApiResponse({
    status: 200,
    description: 'Rate limits retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: { $ref: '#/components/schemas/RateLimitEntity' },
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
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  async findAll(@Query() query: QueryRateLimitsDto): Promise<PaginatedRateLimitsResponse> {
    return this.rateLimitsService.findAll(query);
  }

  /**
   * @desc Get a rate limit by ID
   * @param id - The ID of the rate limit
   * @returns The rate limit
   */
  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['VIEW_RATE_LIMITS'],
  })
  @ApiOperation({
    summary: 'Get Rate Limit by ID',
    description: 'Get a single rate limit policy by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Rate Limit ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Rate limit retrieved successfully',
    type: RateLimitEntity,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Rate limit not found' })
  async findOne(@Param('id') id: string): Promise<RateLimitEntity> {
    return this.rateLimitsService.findOne(id);
  }

  /**
   * @desc Get status of a rate limit by key
   * @param key - The rate limit key
   * @returns The rate limit status
   */
  @Get('status/:key')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['VIEW_RATE_LIMITS'],
  })
  @ApiOperation({
    summary: 'Get Rate Limit Status',
    description: 'Get the current status of a rate limit by its key',
  })
  @ApiParam({
    name: 'key',
    description: 'Rate Limit Key',
    example: 'user:123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Rate limit status retrieved successfully',
    type: RateLimitStatusEntity,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Rate limit not found' })
  async getStatus(@Param('key') key: string): Promise<RateLimitStatusEntity | null> {
    return this.rateLimitsService.getStatus(key);
  }

  /**
   * @desc Get rate limit statistics
   * @returns The rate limit statistics
   */
  @Get('stats/overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['VIEW_RATE_LIMITS'],
  })
  @ApiOperation({
    summary: 'Get Rate Limit Statistics',
    description: 'Get comprehensive statistics about rate limits usage and violations',
  })
  @ApiResponse({
    status: 200,
    description: 'Rate limit statistics retrieved successfully',
    type: RateLimitStatsEntity,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  async getStats(): Promise<RateLimitStatsEntity> {
    return this.rateLimitsService.getStats();
  }

  /**
   * @desc Update a rate limit by ID
   * @param id - The ID of the rate limit
   * @param updateDto - The data for updating the rate limit
   * @returns The updated rate limit
   */
  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['UPDATE_RATE_LIMITS'],
  })
  @ApiOperation({
    summary: 'Update Rate Limit',
    description: 'Update a rate limit policy by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Rate Limit ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiBody({ type: UpdateRateLimitDto })
  @ApiResponse({
    status: 200,
    description: 'Rate limit updated successfully',
    type: RateLimitEntity,
  })
  @ApiResponse({ status: 400, description: 'Bad Request - Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Rate limit not found' })
  @ApiResponse({ status: 409, description: 'Conflict - Rate limit key already exists' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateRateLimitDto,
  ): Promise<RateLimitEntity> {
    return this.rateLimitsService.update(id, updateDto);
  }

  /**
   * @desc Delete a rate limit by ID
   * @param id - The ID of the rate limit
   * @returns The message
   */
  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport'],
    //permissions: ['DELETE_RATE_LIMITS'],
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete Rate Limit',
    description: 'Delete a rate limit policy by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Rate Limit ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Rate limit deleted successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Rate limit deleted successfully' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid token' })
  @ApiResponse({ status: 403, description: 'Forbidden - Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Rate limit not found' })
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.rateLimitsService.remove(id);
  }
}
