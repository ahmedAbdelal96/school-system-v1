import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum LibraryOverviewTimeGrain {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

export enum LibraryOverviewStatusFilter {
  Borrowed = 'borrowed',
  Returned = 'returned',
  Overdue = 'overdue',
}

export enum LibraryDetailsSortBy {
  BorrowDate = 'borrowDate',
  ExpectedReturnDate = 'expectedReturnDate',
  DaysOverdue = 'daysOverdue',
  Status = 'status',
}

export enum LibraryDetailsSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export class QueryLibraryOverviewDto {
  @ApiPropertyOptional({ description: 'Optional school scope override for elevated roles' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({ description: 'Book filter' })
  @IsOptional()
  @IsUUID()
  bookId?: string;

  @ApiPropertyOptional({ description: 'Class filter' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ enum: LibraryOverviewStatusFilter })
  @IsOptional()
  @IsEnum(LibraryOverviewStatusFilter)
  status?: LibraryOverviewStatusFilter;

  @ApiPropertyOptional({
    enum: LibraryOverviewTimeGrain,
    default: LibraryOverviewTimeGrain.Day,
  })
  @IsOptional()
  @IsEnum(LibraryOverviewTimeGrain)
  timeGrain?: LibraryOverviewTimeGrain = LibraryOverviewTimeGrain.Day;

  @ApiPropertyOptional({
    enum: LibraryDetailsSortBy,
    default: LibraryDetailsSortBy.DaysOverdue,
  })
  @IsOptional()
  @IsEnum(LibraryDetailsSortBy)
  sortBy?: LibraryDetailsSortBy = LibraryDetailsSortBy.DaysOverdue;

  @ApiPropertyOptional({
    enum: LibraryDetailsSortOrder,
    default: LibraryDetailsSortOrder.Desc,
  })
  @IsOptional()
  @IsEnum(LibraryDetailsSortOrder)
  sortOrder?: LibraryDetailsSortOrder = LibraryDetailsSortOrder.Desc;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Start date (required)', example: '2026-03-01' })
  @IsDateString()
  dateFrom!: string;

  @ApiPropertyOptional({ description: 'End date (required)', example: '2026-03-31' })
  @IsDateString()
  dateTo!: string;
}
