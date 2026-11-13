import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChatEntity } from './chat.entity';
import { MessageEntity } from './message.entity';

export class PaginatedChatsResponse {
  @ApiProperty({
    type: [ChatEntity],
    description: 'Array of chat entities',
  })
  data: ChatEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
      hasPrev: false,
    },
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export class PaginatedMessagesResponse {
  @ApiProperty({
    type: [MessageEntity],
    description: 'Array of message entities',
  })
  data: MessageEntity[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
      hasPrev: false,
    },
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };

  @ApiPropertyOptional({
    description: 'Chat information',
    example: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Grade 10 Math',
      type: 'Group',
    },
  })
  chat?: {
    id: string;
    name?: string;
    type: string;
  };
}
