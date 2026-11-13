import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import {
  CreateGradeDto,
  UpdateGradeDto,
  QueryGradesDto,
  BulkGradesDto,
  GradeAggregationDto,
} from '../dto';
import {
  GradeEntity,
  StudentGradeAggregationEntity,
  ClassGradeAggregationEntity,
  GradeStatisticsEntity,
  TranscriptEntity,
} from '../entities';

/**
 * ============================================================================
 * GRADE SWAGGER DECORATORS
 * ============================================================================
 *
 * **Purpose**: Centralize Swagger documentation for all grade endpoints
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
 * @ApiCreateGrade()
 * async create(@Body() dto: CreateGradeDto) { ... }
 * ```
 *
 * ============================================================================
 */

// =========================================================================
// CREATE OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Create Grade endpoint
 *
 * **Endpoint**: POST /grades
 * **Auth**: Admin, Manager, Superadmin
 * **Access**: Requires school access
 */
export function ApiCreateGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a new grade',
      description: `
Creates a new grade record in the school system.

**Business Rules**:
- Student must exist and be active
- Subject must exist and be assigned to the class
- Class must exist and belong to the school
- Academic year must be active
- Teacher must exist and be assigned to the subject
- Score must be >= 0 and <= maxScore (if provided)
- GPA value must be between 0 and 4.0
- Grade type is required (e.g., Midterm, Final, Quiz)

**Auto-calculated Fields**:
- gradeLabel: Calculated from grading scale if gradingScaleId provided
- gpaValue: Calculated from score and grading scale

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiBody({ type: CreateGradeDto }),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Grade created successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data or business rules violated',
      schema: {
        example: {
          statusCode: 400,
          message: 'Score cannot exceed maximum score',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Student, subject, class, or teacher not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Student with ID "xxx" not found',
          error: 'Not Found',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.CONFLICT,
      description: 'Duplicate grade entry',
      schema: {
        example: {
          statusCode: 409,
          message: 'Grade already exists for this student, subject, and exam',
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
 * Swagger documentation for Get All Grades endpoint
 *
 * **Endpoint**: GET /grades
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetGrades() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all grades',
      description: `
Retrieves a paginated list of grades with optional filters.

**Features**:
- Pagination support (default: 10 items per page)
- Filter by student, subject, class, academic year, teacher, exam
- Filter by grade status (pending, approved, rejected)
- Filter by grade type
- Search by student or subject name
- Sort by createdAt, updatedAt, score, gradeLabel
- Option to include soft-deleted records

**Performance**:
- Cached for 30 minutes
- Response time: 5-10ms (with cache), 100-200ms (without cache)

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiQuery({ type: QueryGradesDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grades retrieved successfully',
      schema: {
        example: {
          success: true,
          data: [],
          total: 100,
          page: 1,
          limit: 10,
          totalPages: 10,
          message: 'Grades retrieved successfully',
        },
      },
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
 * Swagger documentation for Get Grade by ID endpoint
 *
 * **Endpoint**: GET /grades/:id
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get grade by ID',
      description: `
Retrieves a single grade by its ID with optional relations.

**Includes**:
- Student information
- Subject information
- Class information
- Teacher information
- Academic year information
- Exam information (if applicable)
- Grading scale information (if applicable)

**Performance**:
- Cached for 1 hour
- Response time: 2-5ms (with cache)

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade retrieved successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
      schema: {
        example: {
          statusCode: 404,
          message: 'Grade with ID "xxx" not found',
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
 * Swagger documentation for Update Grade endpoint
 *
 * **Endpoint**: PATCH /grades/:id
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiUpdateGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a grade',
      description: `
Updates an existing grade record.

**Business Rules**:
- Grade must exist and not be deleted
- Grade must not be locked (isLocked = false)
- Grade must not be approved (to update approved grades, reject first)
- Score must be valid
- maxScore cannot be reduced below current score

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiBody({ type: UpdateGradeDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade updated successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data or grade is locked/approved',
      schema: {
        example: {
          statusCode: 400,
          message: 'Cannot update approved grade. Reject the grade first to make changes.',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
 * Swagger documentation for Delete Grade endpoint
 *
 * **Endpoint**: DELETE /grades/:id
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiDeleteGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Soft delete a grade',
      description: `
Soft deletes a grade (marks as deleted, can be restored).

**Business Rules**:
- Grade must exist
- Grade must not be locked
- Grade must not be approved (unapprove first)
- Cannot delete grades that are part of finalized transcripts

**Note**: This is a soft delete. The record is not permanently removed.
Use the restore endpoint to recover deleted grades.

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade deleted successfully',
      schema: {
        example: {
          success: true,
          message: 'Grade deleted successfully',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Cannot delete locked or approved grade',
      schema: {
        example: {
          statusCode: 400,
          message: 'Cannot delete approved grade. Reject or unapprove first.',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
 * Swagger documentation for Restore Grade endpoint
 *
 * **Endpoint**: POST /grades/:id/restore
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiRestoreGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Restore a soft-deleted grade',
      description: `
Restores a previously soft-deleted grade.

**Business Rules**:
- Grade must be soft-deleted
- Student, subject, class must still exist
- Academic year must still be valid

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade restored successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Grade is not deleted',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade with ID "xxx" is not deleted',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade or related entities not found',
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
// APPROVAL OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Approve Grade endpoint
 *
 * **Endpoint**: POST /grades/:id/approve
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiApproveGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Approve a grade',
      description: `
Approves a grade, marking it as finalized.

**Business Rules**:
- Grade must exist and not be deleted
- Grade must be in pending status
- Grade must not be locked
- Approved grades cannot be edited (must be rejected first)

**Effects**:
- Sets status to "approved"
- Records approvedBy and approvedAt
- Clears any rejection reason

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade approved successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Grade is already approved or locked',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade is already approved',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
 * Swagger documentation for Reject Grade endpoint
 *
 * **Endpoint**: POST /grades/:id/reject
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiRejectGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reject a grade',
      description: `
Rejects a grade with a reason.

**Business Rules**:
- Grade must exist and not be deleted
- Grade must not be locked
- Rejection reason is required

**Effects**:
- Sets status to "rejected"
- Records rejection reason
- Clears approval information
- Allows grade to be edited

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          rejectionReason: {
            type: 'string',
            description: 'Reason for rejection',
            example: 'Score exceeds maximum threshold',
          },
        },
        required: ['rejectionReason'],
      },
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade rejected successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Grade is locked or invalid rejection reason',
      schema: {
        example: {
          statusCode: 400,
          message: 'Cannot reject locked grade',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
// LOCK OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Lock Grade endpoint
 *
 * **Endpoint**: POST /grades/:id/lock
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiLockGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Lock a grade',
      description: `
Locks a grade to prevent any further modifications.

**Business Rules**:
- Grade must exist and not be deleted
- Grade must not already be locked
- Typically used for finalized transcripts

**Effects**:
- Sets isLocked to true
- Records lockedBy and lockedAt
- Prevents all updates and deletions
- Can only be unlocked by authorized users

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade locked successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Grade is already locked',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade is already locked',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
 * Swagger documentation for Unlock Grade endpoint
 *
 * **Endpoint**: POST /grades/:id/unlock
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiUnlockGrade() {
  return applyDecorators(
    ApiOperation({
      summary: 'Unlock a grade',
      description: `
Unlocks a previously locked grade to allow modifications.

**Business Rules**:
- Grade must exist and not be deleted
- Grade must be locked
- Only authorized users can unlock grades

**Effects**:
- Sets isLocked to false
- Clears lockedBy and lockedAt
- Allows updates and deletions again

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiParam({
      name: 'id',
      description: 'Grade UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade unlocked successfully',
      type: GradeEntity,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Grade is not locked',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade is not locked',
          error: 'Bad Request',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Grade not found',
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
// BULK OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Bulk Create Grades endpoint
 *
 * **Endpoint**: POST /grades/bulk
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiBulkCreateGrades() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create multiple grades at once',
      description: `
Creates multiple grade records in a single transaction.

**Features**:
- Atomic operation (all or nothing)
- 10-20x faster than individual creates
- Validates all grades before creating
- DoS protection: Max 1000 grades per request

**Business Rules**:
- All business rules from single create apply
- Transaction rolls back if any grade fails validation
- Duplicate detection across the batch

**Performance**:
- ~50-100ms for 100 grades
- ~200-500ms for 1000 grades

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiBody({ type: BulkGradesDto }),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Grades created successfully',
      schema: {
        example: {
          success: true,
          data: [],
          message: '100 grades created successfully',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input data or validation failed',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade #15: Score exceeds maximum score',
          error: 'Bad Request',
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

/**
 * Swagger documentation for Bulk Delete Grades endpoint
 *
 * **Endpoint**: DELETE /grades/bulk
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiBulkDeleteGrades() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete multiple grades at once',
      description: `
Soft deletes multiple grade records in a single transaction.

**Features**:
- Atomic operation (all or nothing)
- 10-20x faster than individual deletes
- Validates all grades before deleting
- DoS protection: Max 1000 grades per request

**Business Rules**:
- Cannot delete locked grades
- Cannot delete approved grades (unapprove first)
- Transaction rolls back if any delete fails

**Permissions**: Admin, Manager, Superadmin
**School Access**: Required
      `.trim(),
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          gradeIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Array of grade UUIDs to delete',
            example: [
              '123e4567-e89b-12d3-a456-426614174000',
              '223e4567-e89b-12d3-a456-426614174000',
            ],
          },
        },
        required: ['gradeIds'],
      },
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grades deleted successfully',
      schema: {
        example: {
          success: true,
          message: '50 grades deleted successfully',
        },
      },
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid input or some grades cannot be deleted',
      schema: {
        example: {
          statusCode: 400,
          message: 'Grade #5 is locked and cannot be deleted',
          error: 'Bad Request',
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
// QUERY OPERATIONS (By Filters)
// =========================================================================

/**
 * Swagger documentation for Get Student Grades endpoint
 *
 * **Endpoint**: GET /grades/student/:studentId
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetStudentGrades() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all grades for a student',
      description: `
Retrieves all grades for a specific student.

**Features**:
- Filter by academic year, subject, class
- Option to include only approved grades
- Sorted by date (newest first)

**Use Case**: Student report cards, parent portal

**Performance**:
- Cached for 15 minutes
- Response time: 5-10ms (with cache)

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'studentId',
      description: 'Student UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'academicYearId',
      required: false,
      description: 'Filter by academic year',
    }),
    ApiQuery({
      name: 'subjectId',
      required: false,
      description: 'Filter by subject',
    }),
    ApiQuery({
      name: 'onlyApproved',
      required: false,
      description: 'Include only approved grades',
      example: true,
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Student grades retrieved successfully',
      type: [GradeEntity],
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Student not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Get Class Grades endpoint
 *
 * **Endpoint**: GET /grades/class/:classId
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetClassGrades() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get all grades for a class',
      description: `
Retrieves all grades for a specific class.

**Features**:
- Filter by academic year, subject, student
- Option to include only approved grades
- Sorted by student name, then date

**Use Case**: Class performance reports, teacher dashboards

**Performance**:
- Cached for 15 minutes

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'classId',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'academicYearId',
      required: false,
      description: 'Filter by academic year',
    }),
    ApiQuery({
      name: 'subjectId',
      required: false,
      description: 'Filter by subject',
    }),
    ApiQuery({
      name: 'onlyApproved',
      required: false,
      description: 'Include only approved grades',
      example: true,
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class grades retrieved successfully',
      type: [GradeEntity],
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

// =========================================================================
// AGGREGATION OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Get Student Aggregation endpoint
 *
 * **Endpoint**: GET /grades/student/:studentId/aggregation
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetStudentAggregation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get student grade aggregation and statistics',
      description: `
Retrieves comprehensive grade statistics for a student.

**Returns**:
- Overall average score
- Overall GPA
- Total number of grades
- Subject-by-subject breakdown
- Latest grade per subject

**Features**:
- Filter by academic year, class
- Calculated from approved grades only

**Use Case**: Student performance analytics, progress tracking

**Performance**:
- Cached for 30 minutes
- Response time: 10-20ms (with cache)

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'studentId',
      description: 'Student UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({ type: GradeAggregationDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Student aggregation retrieved successfully',
      type: StudentGradeAggregationEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Student not found',
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Not authenticated',
    }),
  );
}

/**
 * Swagger documentation for Get Class Aggregation endpoint
 *
 * **Endpoint**: GET /grades/class/:classId/aggregation
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetClassAggregation() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get class grade aggregation and statistics',
      description: `
Retrieves comprehensive grade statistics for a class.

**Returns**:
- Class average score
- Class average GPA
- Total students
- Total grades
- High performers count (GPA >= 3.5)
- Low performers count (GPA < 2.0)

**Features**:
- Filter by academic year, subject
- Calculated from approved grades only

**Use Case**: Class performance analytics, teacher reports

**Performance**:
- Cached for 30 minutes

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'classId',
      description: 'Class UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({ type: GradeAggregationDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Class aggregation retrieved successfully',
      type: ClassGradeAggregationEntity,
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
 * Swagger documentation for Get Grade Statistics endpoint
 *
 * **Endpoint**: GET /grades/statistics
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGetGradeStatistics() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get overall grade statistics',
      description: `
Retrieves overall grade statistics with optional filters.

**Returns**:
- Total number of grades
- Average score
- Average GPA
- Grade distribution (A, B, C, D, F counts)

**Features**:
- Filter by academic year, class, subject
- Calculated from approved grades only

**Use Case**: School-wide analytics, administrative reports

**Performance**:
- Cached for 1 hour

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiQuery({ type: GradeAggregationDto }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Grade statistics retrieved successfully',
      type: GradeStatisticsEntity,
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

// =========================================================================
// TRANSCRIPT OPERATIONS
// =========================================================================

/**
 * Swagger documentation for Generate Transcript endpoint
 *
 * **Endpoint**: GET /grades/student/:studentId/transcript
 * **Auth**: Admin, Manager, Superadmin
 */
export function ApiGenerateTranscript() {
  return applyDecorators(
    ApiOperation({
      summary: 'Generate student transcript',
      description: `
Generates a comprehensive academic transcript for a student.

**Returns**:
- Student information
- All approved grades by academic year
- Subject-by-subject performance
- Overall GPA
- Academic year summaries
- Attendance record
- Remarks and honors

**Features**:
- Filter by academic year
- Only includes approved grades
- Formatted for printing/PDF export

**Use Case**: Official transcripts, transfer documents, graduation records

**Performance**:
- Cached for 2 hours
- Response time: 20-50ms (with cache)

**Permissions**: Admin, Manager, Superadmin
      `.trim(),
    }),
    ApiParam({
      name: 'studentId',
      description: 'Student UUID',
      example: '123e4567-e89b-12d3-a456-426614174000',
    }),
    ApiQuery({
      name: 'academicYearId',
      required: false,
      description: 'Filter by academic year (optional, returns all if omitted)',
    }),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Transcript generated successfully',
      type: TranscriptEntity,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Student not found or has no grades',
      schema: {
        example: {
          statusCode: 404,
          message: 'No grades found for student',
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
