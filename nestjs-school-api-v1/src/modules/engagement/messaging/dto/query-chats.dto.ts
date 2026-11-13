import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsString, IsUUID, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { ChatType } from '../../../../shared/constants/chat.enums';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryChatsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: ChatType,
    description: 'Filter by chat type',
  })
  @IsOptional()
  @IsEnum(ChatType)
  type?: ChatType;

  @ApiPropertyOptional({
    description: 'Search in chat name or description',
    example: 'Math Class',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by creator user ID',
  })
  @IsOptional()
  @IsUUID()
  createdBy?: string;

  @ApiPropertyOptional({
    description: 'Filter by active status',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Include chat members in response',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeMembers?: boolean;

  @ApiPropertyOptional({
    description: 'Include last message in response',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeLastMessage?: boolean;

  @ApiPropertyOptional({
    description: 'Include unread count for current user',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeUnreadCount?: boolean;
}
