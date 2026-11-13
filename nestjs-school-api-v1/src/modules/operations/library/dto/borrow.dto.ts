import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsDateString, IsInt, Min, Max, IsString, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';

export class BorrowBookDto {
  @ApiProperty({
    description: 'Book ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'Book ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  bookId: string;

  @ApiPropertyOptional({
    description: 'Student ID (if omitted, current user can be used for student role)',
    example: '456e7890-e89b-12d3-a456-426614174001',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  @Transform(({ value }) => value?.trim())
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Borrow date (defaults to current date)',
    example: '2025-11-22',
  })
  @IsOptional()
  @IsDateString()
  borrowDate?: string;

  @ApiPropertyOptional({
    description: 'Expected return date (defaults to 14 days from borrow)',
    example: '2025-12-06',
  })
  @IsOptional()
  @IsDateString()
  expectedReturnDate?: string;
}

export class ReturnBookDto {
  @ApiPropertyOptional({
    description: 'Actual return date (defaults to current date)',
    example: '2025-11-25',
  })
  @IsOptional()
  @IsDateString()
  returnDate?: string;
}

export class RenewBookDto {
  @ApiPropertyOptional({
    description: 'Additional days (default 7, max 30)',
    example: 7,
    minimum: 1,
    maximum: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  additionalDays?: number = 7;
}

export class QueryBorrowRecordsDto {
  @ApiPropertyOptional({ description: 'Page number', example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => (value ? parseInt(value, 10) : 1))
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => (value ? parseInt(value, 10) : 10))
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Sort by field',
    example: 'borrowDate',
    enum: [
      'borrowDate',
      'expectedReturnDate',
      'returnDate',
      'status',
      'renewCount',
      'createdAt',
      'updatedAt',
    ],
  })
  @IsOptional()
  @IsIn([
    'borrowDate',
    'expectedReturnDate',
    'returnDate',
    'status',
    'renewCount',
    'createdAt',
    'updatedAt',
  ])
  sortBy?:
    | 'borrowDate'
    | 'expectedReturnDate'
    | 'returnDate'
    | 'status'
    | 'renewCount'
    | 'createdAt'
    | 'updatedAt' = 'borrowDate';

  @ApiPropertyOptional({
    description: 'Sort order',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({
    description: 'General search in student/book fields',
    example: 'ahmed',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  search?: string;

  @ApiPropertyOptional({
    description: 'Student ID',
    example: '456e7890-e89b-12d3-a456-426614174001',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Student ID must be a valid UUID v4' })
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Book ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Book ID must be a valid UUID v4' })
  bookId?: string;

  @ApiPropertyOptional({
    description: 'Borrow record status',
    example: 'borrowed',
    enum: ['borrowed', 'returned', 'overdue'],
  })
  @IsOptional()
  @IsIn(['borrowed', 'returned', 'overdue'])
  status?: string;
}
