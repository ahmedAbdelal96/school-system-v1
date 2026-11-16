/**
 * Bulk Promote Students DTO
 *
 * Data Transfer Object for promoting multiple students to the next grade level.
 * Typically used at the end of academic year for mass promotion.
 *
 * Business rules:
 * - Students must meet promotion criteria (grades, attendance, etc.)
 * - Can optionally assign to new classes in target grade
 * - Validates target grade level exists
 * - Ensures students don't already belong to target grade
 * - Option to bypass grade requirements for exceptional cases
 *
 * Workflow:
 * 1. Validate all students exist and are not deleted
 * 2. Check promotion eligibility (if not bypassed)
 * 3. Update grade level
 * 4. Update class assignment (if provided)
 * 5. Update status if needed (e.g., Graduated for final year)
 * 6. Log promotion in audit trail
 *
 * @author Senior Backend Developer
 * @module Students
 */

import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsUUID,
  ArrayMinSize,
  ArrayMaxSize,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsDateString,
  IsString,
  MaxLength,
} from 'class-validator';
import { StudentStatus } from '@prisma/client';

export class BulkPromoteDto {
  @ApiProperty({
    description: 'Array of student IDs to promote',
    example: ['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-12d3-a456-426614174001'],
    type: [String],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray({ message: 'IDs must be an array' })
  @ArrayMinSize(1, { message: 'At least one student ID is required' })
  @ArrayMaxSize(100, { message: 'Cannot promote more than 100 students at once' })
  @IsUUID('4', { each: true, message: 'Each ID must be a valid UUID' })
  ids: string[];

  @ApiProperty({
    description: 'Target grade level ID to promote students to',
    example: '789e4567-e89b-12d3-a456-426614174004',
  })
  @IsNotEmpty({ message: 'Target grade level ID is required' })
  @IsUUID('4', { message: 'Target grade level ID must be a valid UUID' })
  targetGradeLevelId: string;

  @ApiProperty({ description: 'Academic year the student is currently enrolled in' })
  @IsNotEmpty()
  @IsUUID('4')
  sourceAcademicYearId: string;

  @ApiProperty({ description: 'Academic year receiving the next enrollment' })
  @IsNotEmpty()
  @IsUUID('4')
  targetAcademicYearId: string;

  @ApiProperty({
    description: 'Optional class ID to assign promoted students to',
    example: '456e1234-e89b-12d3-a456-426614174005',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'Class ID must be a valid UUID' })
  targetClassId?: string;

  @ApiProperty({
    description:
      'Deprecated compatibility field. Promotion never changes operational student status; use the dedicated status workflow.',
    enum: StudentStatus,
    example: StudentStatus.Active,
    required: false,
    deprecated: true,
  })
  @IsOptional()
  @IsEnum(StudentStatus, {
    message: `Status must be one of: ${Object.values(StudentStatus).join(', ')}`,
  })
  newStatus?: StudentStatus;

  @ApiProperty({
    description: 'Whether to check promotion eligibility criteria (default: true)',
    example: true,
    required: false,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  checkEligibility?: boolean = true;

  @ApiProperty({
    description: 'Bypass grade requirements for exceptional cases (admin override)',
    example: false,
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  bypassRequirements?: boolean = false;

  @ApiProperty({ description: 'Effective date inside the target academic year' })
  @IsDateString()
  effectiveDate!: string;

  @ApiProperty({ required: false, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/**
 * Response DTO for bulk promotion operation
 */
export class BulkPromoteResponseDto {
  @ApiProperty({
    description: 'Number of students successfully promoted',
    example: 45,
  })
  promoted: number;

  @ApiProperty({
    description: 'Success message',
    example: '45 students promoted to Grade 6 successfully',
  })
  message: string;

  @ApiProperty({
    description: 'Target grade level ID',
    example: '789e4567-e89b-12d3-a456-426614174004',
  })
  targetGradeLevelId: string;

  @ApiProperty({
    description: 'Target grade level name',
    example: 'Grade 6',
  })
  targetGradeLevelName: string;

  @ApiProperty({
    description: 'List of promoted student IDs',
    example: ['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-12d3-a456-426614174001'],
  })
  promotedIds: string[];

  @ApiProperty({
    description: 'Students that failed promotion criteria',
    example: [
      {
        studentId: '123e4567-e89b-12d3-a456-426614174999',
        reason: 'Insufficient attendance percentage (65%, required: 75%)',
      },
    ],
    required: false,
  })
  failed?: Array<{
    studentId: string;
    studentName: string;
    reason: string;
  }>;

  @ApiProperty({
    description: 'Whether eligibility check was performed',
    example: true,
  })
  eligibilityChecked: boolean;

  @ApiProperty({
    description: 'The authoritative eligibility outcome used by this command',
    enum: ['verified', 'manual_override'],
  })
  eligibilityOutcome: 'verified' | 'manual_override';

  @ApiProperty({
    description: 'Whether an explicit administrative override was used',
    example: true,
  })
  manualOverride: boolean;
}
