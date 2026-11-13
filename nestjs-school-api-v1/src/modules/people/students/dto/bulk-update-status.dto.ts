/**
 * Bulk Update Student Status DTO
 *
 * Data Transfer Object for updating the status of multiple students simultaneously.
 * Useful for batch operations like suspending students, marking as graduated, etc.
 *
 * Use cases:
 * - Graduating an entire class
 * - Suspending multiple students for disciplinary reasons
 * - Marking students as transferred to another school
 * - Activating/deactivating students in bulk
 *
 * Performance optimization:
 * - Uses Prisma's updateMany for efficient batch updates
 * - Transaction-based to ensure atomicity
 * - Limited to 100 students per request to prevent timeouts
 *
 * @author Senior Backend Developer
 * @module Students
 */

import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsUUID, ArrayMinSize, ArrayMaxSize, IsNotEmpty } from 'class-validator';
import { StudentStatus } from '@prisma/client';

export class BulkUpdateStatusDto {
  @ApiProperty({
    description: 'Array of student IDs to update',
    example: ['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-12d3-a456-426614174001'],
    type: [String],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray({ message: 'IDs must be an array' })
  @ArrayMinSize(1, { message: 'At least one student ID is required' })
  @ArrayMaxSize(100, { message: 'Cannot update more than 100 students at once' })
  @IsUUID('4', { each: true, message: 'Each ID must be a valid UUID' })
  ids: string[];

  @ApiProperty({
    description: 'New status to apply to all students',
    enum: StudentStatus,
    example: StudentStatus.Active,
    enumName: 'StudentStatus',
  })
  @IsNotEmpty({ message: 'Status is required' })
  @IsEnum(StudentStatus, {
    message: `Status must be one of: ${Object.values(StudentStatus).join(', ')}`,
  })
  status: StudentStatus;
}

/**
 * Response DTO for bulk status update operation
 */
export class BulkUpdateStatusResponseDto {
  @ApiProperty({
    description: 'Number of students successfully updated',
    example: 25,
  })
  updated: number;

  @ApiProperty({
    description: 'Success message',
    example: '25 students updated to Active status',
  })
  message: string;

  @ApiProperty({
    description: 'The new status that was applied',
    enum: StudentStatus,
    example: StudentStatus.Active,
  })
  newStatus: StudentStatus;

  @ApiProperty({
    description: 'List of updated student IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-12d3-a456-426614174001'],
  })
  updatedIds: string[];
}
