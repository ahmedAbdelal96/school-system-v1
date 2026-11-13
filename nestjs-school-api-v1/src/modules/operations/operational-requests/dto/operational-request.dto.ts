import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export enum ParentRequestKind {
  ABSENCE = 'ABSENCE',
  EARLY_LEAVE = 'EARLY_LEAVE',
}

export enum StaffRequestKind {
  LEAVE = 'LEAVE',
  GENERAL_REQUEST = 'GENERAL_REQUEST',
}

export enum OperationalRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export class CreateParentAbsenceDto {
  @ApiProperty({ example: '2026-09-22' })
  @IsDateString()
  fromDate!: string;

  @ApiPropertyOptional({ example: '2026-09-23' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiProperty({ example: 'Medical appointment' })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ example: 'The student will return with the guardian.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];

  @ApiPropertyOptional({ example: 'parent-absence-unique-key' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class CreateEarlyLeaveDto {
  @ApiProperty({ example: '2026-09-22' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: '13:30', description: '24-hour HH:mm local school time' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  requestedLeaveTime!: string;

  @ApiProperty({ example: 'Family appointment' })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ example: 'Grandfather will collect the student.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  pickupDetails?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];

  @ApiPropertyOptional({ example: 'early-leave-unique-key' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class CreateStaffRequestDto {
  @ApiProperty({ enum: StaffRequestKind })
  @IsEnum(StaffRequestKind)
  requestType!: StaffRequestKind;

  @ApiProperty({ example: '2026-09-22' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ example: '2026-09-23' })
  @IsDateString()
  endDate!: string;

  @ApiProperty({ example: 'Personal leave request' })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ example: 'I will hand over my duties before leave.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];

  @ApiPropertyOptional({ example: 'staff-request-unique-key' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class ReviewRequestDto {
  @ApiPropertyOptional({ example: 'Reviewed and approved by school administration.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}

export class CancelRequestDto {
  @ApiPropertyOptional({ example: 'The appointment was rescheduled.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class QueryOperationalRequestsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OperationalRequestStatus })
  @IsOptional()
  @IsEnum(OperationalRequestStatus)
  status?: OperationalRequestStatus;

  @ApiPropertyOptional({ enum: ParentRequestKind })
  @IsOptional()
  @IsEnum(ParentRequestKind)
  parentType?: ParentRequestKind;

  @ApiPropertyOptional({ enum: StaffRequestKind })
  @IsOptional()
  @IsEnum(StaffRequestKind)
  staffType?: StaffRequestKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requesterId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  toDate?: string;
}
