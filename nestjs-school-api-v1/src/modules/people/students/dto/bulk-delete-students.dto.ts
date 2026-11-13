/**
 * Bulk Delete Students DTO
 *
 * Data Transfer Object for bulk soft-deleting multiple students.
 * Implements validation to ensure data integrity and prevent accidental mass deletions.
 *
 * Security considerations:
 * - Limited to maximum 100 students per request to prevent system overload
 * - Requires admin/superadmin role (enforced at controller level)
 * - All deletes are soft deletes (data is not permanently removed)
 * - Deletion is logged with deletedBy and deletedAt timestamps
 *
 * @author Senior Backend Developer
 * @module Students
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, ArrayMinSize, ArrayMaxSize } from 'class-validator';

export class BulkDeleteStudentsDto {
  @ApiProperty({
    description: 'Array of student IDs to soft delete',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
      '123e4567-e89b-12d3-a456-426614174002',
    ],
    type: [String],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray({ message: 'IDs must be an array' })
  @ArrayMinSize(1, { message: 'At least one student ID is required' })
  @ArrayMaxSize(100, { message: 'Cannot delete more than 100 students at once' })
  @IsUUID('4', { each: true, message: 'Each ID must be a valid UUID' })
  ids: string[];
}

/**
 * Response DTO for bulk delete operation
 */
export class BulkDeleteStudentsResponseDto {
  @ApiProperty({
    description: 'Number of students successfully deleted',
    example: 3,
  })
  deleted: number;

  @ApiProperty({
    description: 'Success message',
    example: '3 students deleted successfully',
  })
  message: string;

  @ApiProperty({
    description: 'List of deleted student IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-12d3-a456-426614174001'],
  })
  deletedIds: string[];
}
