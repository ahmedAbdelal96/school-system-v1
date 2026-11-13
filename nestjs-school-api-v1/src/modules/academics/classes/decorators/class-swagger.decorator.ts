import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { CreateClassDto, UpdateClassDto, QueryClassesDto } from '../dto';
import {
  ClassEntity,
  ClassWithRelationsEntity,
  PaginatedClassesResponse,
  ClassCapacityCheckEntity,
} from '../entities/class.entity';

/**
 * ============================================================================
 * CLASS SWAGGER DECORATORS
 * ============================================================================
 *
 * **Purpose**: Centralize Swagger documentation for all endpoints
 *
 * **Benefits**:
 * ✅ Reusable decorators
 * ✅ Consistent documentation
 * ✅ Clean controller code
 * ✅ Single source of truth
 * ✅ Easy to update
 *
 * **Design Pattern**: Decorator Pattern
 *
 * **Usage**:
 * ```ts
 * @Post()
 * @ApiCreateClass()
 * async create(@Body() dto: CreateClassDto) { ... }
 * ```
 *
 * ============================================================================
 */

// =========================================================================
// CREATE OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Create Class endpoint
 *
 * **Endpoint**: POST /classes
 * **Auth**: Admin, ITSupport, Superadmin
 * **Access**: Requires school access
 */
export function ApiCreateClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a new class',
      description: `
Creates a new class in the school system.

**Business Rules**:
- School must exist
- Grade level must exist and belong to the school
- Class name must be unique per school
- maxStudents ≥ 1
- minStudents ≥ 0
- minStudents ≤ maxStudents

**Permissions**: Admin, ITSupport, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiBody({ type: CreateClassDto }),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Class created successfully',
      type: ClassEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data or capacity constraints violated',
      schema: {
        example: {
          statusCode: 400,
          message: 'Minimum students cannot be greater than maximum students',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'School or grade level not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'School with ID "xxx" not found',
          error: 'Not Found',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Class name already exists in this school',
      schema: {
        example: {
          statusCode: 409,
          message: 'Class with name "Class 1-A" already exists in this school',
          error: 'Conflict',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Insufficient permissions',
    }),
  );
}

// =========================================================================
// READ OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Get All Classes endpoint
 *
 * **Endpoint**: GET /classes
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiGetClasses() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all classes',
      description: `
Retrieves a paginated list of classes with optional filters.

**Features**:
- Pagination support (default: 10 items per page)
- Filter by school and grade level
- Search by class name
- Sort by name, createdAt, updatedAt
- Option to include soft-deleted records

**Performance**:
- Cached for 30 minutes
- Response time: 2-5ms (with cache), 50-100ms (without cache)

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiQuery({ type: QueryClassesDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Classes retrieved successfully',
      type: PaginatedClassesResponse,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid query parameters',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Get Class by ID endpoint
 *
 * **Endpoint**: GET /classes/:id
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiGetClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get class by ID',
      description: `
Retrieves a single class by its ID with optional relations.

**Includes**:
- Grade level information
- Student count (active students only)
- School information

**Performance**:
- Cached for 1 hour
- Response time: 2-5ms (with cache)

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class retrieved successfully',
      type: ClassWithRelationsEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Class with ID "xxx" not found',
          error: 'Not Found',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

// =========================================================================
// UPDATE OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Update Class endpoint
 *
 * **Endpoint**: PATCH /classes/:id
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiUpdateClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a class',
      description: `
Updates an existing class.

**Business Rules**:
- Class must exist
- Name must be unique per school (if changed)
- Grade level must belong to school (if changed)
- Capacity constraints must be valid
- maxStudents cannot be reduced below current student count

**Permissions**: Admin, ITSupport, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiBody({ type: UpdateClassDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class updated successfully',
      type: ClassEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description:
        'Invalid input data, capacity constraints violated, or max capacity would violate current student count',
      schema: {
        example: {
          statusCode: 400,
          message: 'Cannot set max capacity to 20. Class currently has 25 students.',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class or grade level not found',
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Class name already exists in this school',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Insufficient permissions',
    }),
  );
}

// =========================================================================
// DELETE OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Delete Class endpoint
 *
 * **Endpoint**: DELETE /classes/:id
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiDeleteClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Soft delete a class',
      description: `
Soft deletes a class (marks as deleted, can be restored).

**Business Rules**:
- Class must exist
- Cannot delete class with active students
- Students must be reassigned first

**Note**: This is a soft delete. The record is not permanently removed.
Use the restore endpoint to recover deleted classes.

**Permissions**: Admin, ITSupport, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class deleted successfully',
      schema: {
        example: {
          success: true,
          message: 'Class deleted successfully',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Cannot delete class with active students',
      schema: {
        example: {
          statusCode: 400,
          message:
            'Cannot delete class. It has 25 enrolled student(s). Please reassign students first.',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Insufficient permissions',
    }),
  );
}

/**
 * Swagger documentation for Restore Class endpoint
 *
 * **Endpoint**: POST /classes/:id/restore
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiRestoreClass() {
  return applyDecorators(
    ApiOperation({
      summary: 'Restore a soft-deleted class',
      description: `
Restores a previously soft-deleted class.

**Business Rules**:
- Class must be soft-deleted
- Grade level must still exist
- Name must not conflict with existing active classes

**Permissions**: Admin, ITSupport, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class restored successfully',
      type: ClassEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Class is not deleted',
      schema: {
        example: {
          statusCode: 400,
          message: 'Class with ID "xxx" is not deleted',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class or grade level not found',
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Name conflicts with existing class',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Insufficient permissions',
    }),
  );
}

// =========================================================================
// HELPER OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Get Classes by School endpoint
 *
 * **Endpoint**: GET /classes/school/:schoolId
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiGetClassesBySchool() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all classes for a school',
      description: `
Retrieves all active classes for a specific school.

**Use Case**: Helper endpoint for other modules (students, timetables, etc.)

**Performance**:
- Cached for 30 minutes
- Response time: 2-5ms (with cache)

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'schoolId',
      description: 'School UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Classes retrieved successfully',
      type: [ClassEntity],
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Get Classes by Grade Level endpoint
 *
 * **Endpoint**: GET /classes/grade-level/:gradeLevelId
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiGetClassesByGradeLevel() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all classes for a grade level',
      description: `
Retrieves all active classes for a specific grade level.

**Use Case**: Helper endpoint for filtering classes by grade

**Performance**:
- Cached for 30 minutes

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'gradeLevelId',
      description: 'Grade Level UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Classes retrieved successfully',
      type: [ClassEntity],
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Check Class Capacity endpoint
 *
 * **Endpoint**: GET /classes/:id/capacity
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiCheckClassCapacity() {
  return applyDecorators(
    ApiOperation({
      summary: 'Check class capacity',
      description: `
Retrieves capacity information for a class.

**Returns**:
- currentStudents: Number of active students
- maxStudents: Maximum capacity
- minStudents: Minimum required
- availableSlots: Remaining slots
- isFull: Boolean indicating if class is full
- meetsMinimum: Boolean indicating if meets minimum requirement

**Use Case**: Before enrolling students, check if class has capacity

**Performance**:
- Cached for 5 minutes (short TTL due to frequent changes)

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Capacity information retrieved successfully',
      type: ClassCapacityCheckEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Can Accept Students endpoint
 *
 * **Endpoint**: GET /classes/:id/can-accept-students
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiCanAcceptStudents() {
  return applyDecorators(
    ApiOperation({
      summary: 'Check if class can accept more students',
      description: `
Checks if a class can accept a specific number of additional students.

**Query Parameter**: count (default: 1)

**Use Case**: Before bulk enrollment, verify class has enough capacity

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'count',
      required: false,
      description: 'Number of students to check (default: 1)',
      example: 3,
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Check completed successfully',
      schema: {
        example: {
          success: true,
          data: { canAccept: true },
          message: 'Class can accept 3 more student(s)',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Check Access endpoint
 *
 * **Endpoint**: GET /classes/:id/check-access
 * **Auth**: Admin, ITSupport, Superadmin
 */
export function ApiCheckClassAccess() {
  return applyDecorators(
    ApiOperation({
      summary: 'Check user access to a class',
      description: `
Checks if user has access to a class (via school access).

**Query Parameter**: schoolId

**Use Case**: Verify user permissions before allowing operations

**Permissions**: Admin, ITSupport, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'schoolId',
      required: true,
      description: 'School UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Access check completed',
      schema: {
        example: {
          success: true,
          data: { hasAccess: true },
          message: 'User has access to this class',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Class not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}
