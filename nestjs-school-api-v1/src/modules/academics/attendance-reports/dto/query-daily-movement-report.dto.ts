import { ApiPropertyOptional } from '@nestjs/swagger';
import { AttendanceLocationType, AttendanceStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ReportSortOrder } from './query-class-attendance-summary.dto';

export enum DailyMovementExceptionType {
  LateArrival = 'LATE_ARRIVAL',
  MissingCheckout = 'MISSING_CHECKOUT',
  IncompleteMovement = 'INCOMPLETE_MOVEMENT',
  CheckoutWithoutCheckin = 'CHECKOUT_WITHOUT_CHECKIN',
  DuplicateCheckin = 'DUPLICATE_CHECKIN',
  DuplicateCheckout = 'DUPLICATE_CHECKOUT',
}

export enum DailyMovementExceptionSortBy {
  EventDate = 'eventDate',
  StudentName = 'studentName',
  LatestEventTime = 'latestEventTime',
  CheckInTime = 'checkInTime',
  CheckOutTime = 'checkOutTime',
  LateByMinutes = 'lateByMinutes',
  MinutesOpen = 'minutesOpen',
}

export class QueryDailyMovementReportDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Academic year filter' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Academic term filter' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({ description: 'Grade level filter' })
  @IsOptional()
  @IsUUID()
  gradeLevelId?: string;

  @ApiPropertyOptional({ description: 'Class filter' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Specific student filter' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    enum: AttendanceLocationType,
    description: 'Operational location type filter',
  })
  @IsOptional()
  @IsEnum(AttendanceLocationType)
  locationType?: AttendanceLocationType;

  @ApiPropertyOptional({
    enum: DailyMovementExceptionType,
    description: 'Optional exception type filter for exception rows',
  })
  @IsOptional()
  @IsEnum(DailyMovementExceptionType)
  exceptionType?: DailyMovementExceptionType;

  @ApiPropertyOptional({
    enum: AttendanceStatus,
    description: 'Optional movement status filter for operational lists',
  })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  movementStatus?: AttendanceStatus;

  @ApiPropertyOptional({ description: 'Start date', example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ description: 'End date', example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    enum: DailyMovementExceptionSortBy,
    default: DailyMovementExceptionSortBy.EventDate,
  })
  @IsOptional()
  @IsEnum(DailyMovementExceptionSortBy)
  sortBy?: DailyMovementExceptionSortBy = DailyMovementExceptionSortBy.EventDate;

  @ApiPropertyOptional({ enum: ReportSortOrder, default: ReportSortOrder.Desc })
  @IsOptional()
  @IsEnum(ReportSortOrder)
  sortOrder?: ReportSortOrder = ReportSortOrder.Desc;
}
