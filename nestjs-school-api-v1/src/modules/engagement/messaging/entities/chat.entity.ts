import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChatType } from '../../../../shared/constants/chat.enums';

export class ChatEntity {
  @ApiProperty({
    description: 'Unique chat identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    enum: ChatType,
    description: 'Type of chat',
    example: 'Group',
  })
  type: ChatType;

  @ApiPropertyOptional({
    description: 'Chat name',
    example: 'Grade 10 Math Class',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Chat name in Arabic',
    example: 'صف عشرة رياضيات',
  })
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Chat description',
    example: 'Discussion group for Grade 10 Mathematics',
  })
  description?: string;

  @ApiPropertyOptional({
    description: 'Chat avatar URL',
    example: 'https://example.com/avatar.jpg',
  })
  avatarUrl?: string;

  @ApiProperty({
    description: 'Chat creator user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  createdBy: string;

  @ApiProperty({
    description: 'School ID this chat belongs to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Whether the chat is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Chat creation timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-11-19T10:30:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'Number of members in the chat',
    example: 25,
  })
  memberCount?: number;

  @ApiPropertyOptional({
    description: 'Current user unread message count',
    example: 3,
  })
  unreadCount?: number;

  @ApiPropertyOptional({
    type: Object,
    description: 'Last message in the chat',
  })
  lastMessage?: any;

  @ApiPropertyOptional({
    type: [Object],
    description: 'Chat members (included when requested)',
  })
  members?: any[];
}

export class ChatWithDetailsEntity {
  @ApiProperty({
    description: 'Unique chat identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    enum: ChatType,
    description: 'Type of chat',
    example: 'Group',
  })
  type: ChatType;

  @ApiPropertyOptional({
    description: 'Chat name',
    example: 'Grade 10 Math Class',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Chat name in Arabic',
    example: 'صف عشرة رياضيات',
  })
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Chat description',
    example: 'Discussion group for Grade 10 Mathematics',
  })
  description?: string;

  @ApiPropertyOptional({
    description: 'Chat avatar URL',
    example: 'https://example.com/avatar.jpg',
  })
  avatarUrl?: string;

  @ApiProperty({
    description: 'Chat creator user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  createdBy: string;

  @ApiProperty({
    description: 'School ID this chat belongs to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    description: 'Whether the chat is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Chat creation timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-11-19T10:30:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    description: 'Number of members in the chat',
    example: 25,
  })
  memberCount?: number;

  @ApiPropertyOptional({
    description: 'Current user unread message count',
    example: 3,
  })
  unreadCount?: number;

  @ApiPropertyOptional({
    type: [Object],
    description: 'Detailed chat members with user information',
  })
  members?: any[];

  @ApiPropertyOptional({
    type: Object,
    description: 'Last message with sender details',
  })
  lastMessage?: any;

  @ApiPropertyOptional({
    description: 'Chat statistics',
  })
  stats?: {
    totalMessages: number;
    activeMembers: number;
    lastActivity: Date;
  };
}
