import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryBooksDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search in title, Arabic title, author, Arabic author, and ISBN',
    example: 'Harry Potter',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by author', example: 'J.K. Rowling' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  author?: string;

  @ApiPropertyOptional({ description: 'Filter by ISBN', example: '978-0-7475-3269-9' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  isbn?: string;

  @ApiPropertyOptional({ description: 'Filter by availability', example: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  available?: boolean;

  @ApiPropertyOptional({ description: 'Include borrow records relation', example: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  includeBorrowRecords?: boolean;

  @ApiPropertyOptional({ description: 'Include borrow count relation', example: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  includeBorrowCount?: boolean;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['title', 'author', 'isbn', 'available', 'createdAt', 'updatedAt'],
    example: 'title',
  })
  @IsOptional()
  @IsIn(['title', 'author', 'isbn', 'available', 'createdAt', 'updatedAt'])
  sortBy?: 'title' | 'author' | 'isbn' | 'available' | 'createdAt' | 'updatedAt' = 'title';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    example: 'asc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'asc';
}
