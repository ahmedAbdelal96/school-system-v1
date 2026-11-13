import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsString, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { MessageType } from '../../../../shared/constants/chat.enums';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryMessagesDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: MessageType,
    description: 'Filter by message type',
  })
  @IsOptional()
  @IsEnum(MessageType)
  messageType?: MessageType;

  @ApiPropertyOptional({
    description: 'Filter by sender user ID',
  })
  @IsOptional()
  @IsUUID()
  senderId?: string;

  @ApiPropertyOptional({
    description: 'Search in message content',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  search?: string;
}
