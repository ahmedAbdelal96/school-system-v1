import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';
import { RoleType, UserStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import sanitizeHtml from 'sanitize-html';

export class QueryNotificationRecipientsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Search by full name, Arabic name, email, or phone',
    example: 'ahmed',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }) =>
    value
      ? sanitizeHtml(String(value).trim(), {
          allowedTags: [],
          allowedAttributes: {},
        })
      : undefined,
  )
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter recipients by role',
    enum: RoleType,
    example: RoleType.Student,
  })
  @IsOptional()
  @IsEnum(RoleType)
  role?: RoleType;

  @ApiPropertyOptional({
    description: 'Filter recipients by user status',
    enum: UserStatus,
    example: UserStatus.Active,
  })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({
    description: 'Filter student/parent recipients by class',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4')
  classId?: string;

  @ApiPropertyOptional({
    description: 'Filter student/parent recipients by grade level',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4')
  gradeLevelId?: string;

  @ApiPropertyOptional({
    description: 'Return only recipients with a non-empty email',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  requiresEmail?: boolean;

  @ApiPropertyOptional({
    description: 'Return only recipients with a non-empty phone',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  requiresPhone?: boolean;
}
