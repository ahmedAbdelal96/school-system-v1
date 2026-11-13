import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody } from '@nestjs/swagger';
import { AcademicYearEntity } from '../entities/academic-year.entity';
import { CreateAcademicYearDto, UpdateAcademicYearDto } from '../dto';

/**
 * Swagger Decorators for Academic Years API
 *
 * **Purpose**: Keep controllers clean by extracting Swagger documentation
 *
 * **Benefits**:
 * - Controllers focus on routing only
 * - Documentation is centralized and reusable
 * - Easy to update API docs without touching controllers
 * - Reduces controller file size significantly
 */

/**
 * Swagger documentation for Create Academic Year endpoint
 */
export function ApiCreateAcademicYear() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a new academic year',
      description:
        'Creates a new academic year for a specific school. Validates that dates do not overlap with existing years.',
    }),
    ApiBody({ type: CreateAcademicYearDto }),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Academic year created successfully',
      type: AcademicYearEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data (e.g., start date after end date, date span too long)',
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'School not found',
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Academic year overlaps with an existing year',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized - JWT token missing or invalid',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Forbidden - insufficient permissions',
    }),
  );
}

/**
 * Swagger documentation for Get All Academic Years endpoint
 */
export function ApiFindAllAcademicYears() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all academic years',
      description:
        'Retrieve a paginated list of academic years with optional filtering and sorting.',
    }),
    ApiQuery({
      name: 'page',
      required: false,
      type: Number,
      description: 'Page number (default: 1)',
      example: 1,
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      type: Number,
      description: 'Items per page (default: 10, max: 100)',
      example: 10,
    }),
    ApiQuery({
      name: 'search',
      required: false,
      type: String,
      description: 'Search in academic year name (English or Arabic)',
      example: '2023-2024',
    }),
    ApiQuery({
      name: 'schoolId',
      required: false,
      type: String,
      description: 'Filter by school ID (UUID)',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'sortBy',
      required: false,
      enum: ['name', 'startDate', 'endDate', 'createdAt'],
      description: 'Field to sort by (default: startDate)',
      example: 'startDate',
    }),
    ApiQuery({
      name: 'sortOrder',
      required: false,
      enum: ['asc', 'desc'],
      description: 'Sort order (default: desc)',
      example: 'desc',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Academic years retrieved successfully',
      schema: {
        type: 'object',
        properties: {
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/AcademicYearEntity' },
          },
          meta: {
            type: 'object',
            properties: {
              total: { type: 'number', example: 50 },
              page: { type: 'number', example: 1 },
              limit: { type: 'number', example: 10 },
              totalPages: { type: 'number', example: 5 },
              hasNextPage: { type: 'boolean', example: true },
              hasPreviousPage: { type: 'boolean', example: false },
            },
          },
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid query parameters',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized',
    }),
  );
}

/**
 * Swagger documentation for Get Single Academic Year endpoint
 */
export function ApiFindOneAcademicYear() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get academic year by ID',
      description: 'Retrieve a single academic year by its UUID.',
    }),
    ApiParam({
      name: 'id',
      type: String,
      description: 'Academic year ID (UUID)',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Academic year found successfully',
      type: AcademicYearEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Academic year not found',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Forbidden - user does not have access to this academic year',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized',
    }),
  );
}

/**
 * Swagger documentation for Update Academic Year endpoint
 */
export function ApiUpdateAcademicYear() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update an academic year',
      description:
        'Update an existing academic year. Validates that new dates do not overlap with other years.',
    }),
    ApiParam({
      name: 'id',
      type: String,
      description: 'Academic year ID (UUID)',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiBody({ type: UpdateAcademicYearDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Academic year updated successfully',
      type: AcademicYearEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data',
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Academic year or school not found',
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Updated dates overlap with another academic year',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Forbidden',
    }),
  );
}

/**
 * Swagger documentation for Delete Academic Year endpoint
 */
export function ApiDeleteAcademicYear() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete an academic year',
      description: 'Permanently delete an academic year by its ID.',
    }),
    ApiParam({
      name: 'id',
      type: String,
      description: 'Academic year ID (UUID)',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Academic year deleted successfully',
      schema: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Academic year deleted successfully' },
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Academic year not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Forbidden',
    }),
  );
}

/**
 * Swagger documentation for Get Current Academic Year endpoint
 */
export function ApiGetCurrentAcademicYear() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get current academic year for a school',
      description:
        'Retrieve the currently active academic year for a specific school (where current date is between start and end dates).',
    }),
    ApiQuery({
      name: 'schoolId',
      type: String,
      description: 'School ID (UUID)',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Current academic year found',
      type: AcademicYearEntity,
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'No current academic year (returns null)',
      schema: {
        type: 'null',
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid schoolId',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Unauthorized',
    }),
  );
}
