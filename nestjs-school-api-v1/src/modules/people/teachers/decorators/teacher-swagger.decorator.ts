import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody } from '@nestjs/swagger';
import {
  TeacherEntity,
  TeacherWithUserEntity,
  PaginatedTeachersResponse,
} from '../entities/teacher.entity';
import { CreateTeacherDto } from '../dto';

/**
 * ============================================================================
 * TEACHER SWAGGER DECORATORS
 * ============================================================================
 *
 * **Purpose**: Centralized Swagger Documentation (DRY Principle)
 *
 * **Benefits**:
 * ✅ Reusable decorators
 * ✅ Consistent documentation
 * ✅ Controller simplification
 * ✅ Easy maintenance
 * ✅ Single source of truth
 *
 * **Usage**:
 * ```typescript
 * @Post()
 * @ApiCreateTeacher()
 * async create(@Body() dto: CreateTeacherDto) { ... }
 * ```
 *
 * ============================================================================
 */

// =========================================================================
// CREATE TEACHER
// =========================================================================

export function ApiCreateTeacher() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a new teacher',
      description:
        'Link a user to a school as a teacher. User must have Teacher role. One teacher record per user per school.',
    }),
    ApiBody({
      type: CreateTeacherDto,
      description: 'Teacher creation data',
      examples: {
        example1: {
          summary: 'Create teacher',
          value: {
            userId: '123e4567-e89b-12d3-a456-426614174000',
            schoolId: '123e4567-e89b-12d3-a456-426614174001',
          },
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Teacher created successfully',
      type: TeacherWithUserEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'User does not have Teacher role',
      schema: {
        example: {
          statusCode: 400,
          message: 'User with ID "..." does not have Teacher role. Current role: Student',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'User or School not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'User with ID "..." not found',
          error: 'Not Found',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'User is already a teacher at this school',
      schema: {
        example: {
          statusCode: 409,
          message: 'User is already registered as a teacher at this school',
          error: 'Conflict',
        },
      },
    }),
  );
}

// =========================================================================
// GET ALL TEACHERS
// =========================================================================

export function ApiGetTeachers() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all teachers',
      description:
        'Retrieve paginated list of teachers with filtering and sorting. Supports search by name or email.',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teachers retrieved successfully',
      type: PaginatedTeachersResponse,
    }),
  );
}

// =========================================================================
// GET TEACHER BY ID
// =========================================================================

export function ApiGetTeacher() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get teacher by ID',
      description: 'Retrieve a single teacher with user information',
    }),
    ApiParam({
      name: 'id',
      description: 'Teacher UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher retrieved successfully',
      type: TeacherWithUserEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Teacher not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Teacher with ID "..." not found',
          error: 'Not Found',
        },
      },
    }),
  );
}

// =========================================================================
// DELETE TEACHER
// =========================================================================

export function ApiDeleteTeacher() {
  return applyDecorators(
    ApiOperation({
      summary: 'Soft delete teacher',
      description:
        'Soft delete a teacher (marks as deleted). Cannot delete teacher with active assignments (class subjects, homework, timetables).',
    }),
    ApiParam({
      name: 'id',
      description: 'Teacher UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher deleted successfully',
      type: TeacherEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Teacher has active assignments',
      schema: {
        example: {
          statusCode: 400,
          message:
            'Cannot delete teacher. They have active assignments: 5 class subject assignment(s), 3 homework assignment(s). Please reassign or remove these first.',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Teacher not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Teacher with ID "..." not found',
          error: 'Not Found',
        },
      },
    }),
  );
}

// =========================================================================
// RESTORE TEACHER
// =========================================================================

export function ApiRestoreTeacher() {
  return applyDecorators(
    ApiOperation({
      summary: 'Restore soft-deleted teacher',
      description:
        'Restore a soft-deleted teacher. Validates user and school still exist, and no conflicts.',
    }),
    ApiParam({
      name: 'id',
      description: 'Teacher UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher restored successfully',
      type: TeacherEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Teacher is not deleted',
      schema: {
        example: {
          statusCode: 400,
          message: 'Teacher with ID "..." is not deleted',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Teacher, User, or School not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'User with ID "..." not found',
          error: 'Not Found',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'User is already a teacher at this school',
      schema: {
        example: {
          statusCode: 409,
          message: 'User is already registered as a teacher at this school',
          error: 'Conflict',
        },
      },
    }),
  );
}

// =========================================================================
// GET TEACHERS BY SCHOOL
// =========================================================================

export function ApiGetTeachersBySchool() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get teachers for current school',
      description: 'Retrieve all teachers for the authenticated tenant school',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teachers retrieved successfully',
      type: [TeacherWithUserEntity],
    }),
  );
}

// =========================================================================
// GET TEACHERS BY USER
// =========================================================================

export function ApiGetTeachersByUser() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get teachers by user',
      description: 'Get all teacher records for a specific user (across all schools)',
    }),
    ApiParam({
      name: 'userId',
      description: 'User UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher records retrieved successfully',
      type: [TeacherWithUserEntity],
    }),
  );
}

// =========================================================================
// CHECK IF USER IS TEACHER
// =========================================================================

export function ApiCheckIsTeacher() {
  return applyDecorators(
    ApiOperation({
      summary: 'Check if user is teacher',
      description: 'Check if a user is a teacher at any school',
    }),
    ApiParam({
      name: 'userId',
      description: 'User UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher status check result',
      schema: {
        type: 'object',
        properties: {
          isTeacher: { type: 'boolean', example: true },
        },
      },
    }),
  );
}

// =========================================================================
// GET TEACHER BY USER AND SCHOOL
// =========================================================================

export function ApiGetTeacherByUserAndSchool() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get teacher by user in current school',
      description: 'Get teacher record for specific user within the authenticated tenant school',
    }),
    ApiParam({
      name: 'userId',
      description: 'User UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Teacher record retrieved successfully',
      type: TeacherWithUserEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Teacher record not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Teacher record not found for user "..." at school "..."',
          error: 'Not Found',
        },
      },
    }),
  );
}

// =========================================================================
// CHECK ACCESS
// =========================================================================

export function ApiCheckTeacherAccess() {
  return applyDecorators(
    ApiOperation({
      summary: 'Check teacher access',
      description: 'Check if user has access to a teacher via school',
    }),
    ApiParam({
      name: 'id',
      description: 'Teacher UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Access check result',
      schema: {
        type: 'object',
        properties: {
          hasAccess: { type: 'boolean', example: true },
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Teacher not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Teacher with ID "..." not found',
          error: 'Not Found',
        },
      },
    }),
  );
}
