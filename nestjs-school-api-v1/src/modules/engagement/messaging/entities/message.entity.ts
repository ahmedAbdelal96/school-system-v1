import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MessageType, MessageStatus } from '../../../../shared/constants/chat.enums';

export class MessageEntity {
  @ApiProperty({
    description: 'Unique message identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Chat ID this message belongs to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  chatId: string;

  @ApiProperty({
    description: 'Sender user ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  senderId: string;

  @ApiProperty({
    description: 'School ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  schoolId: string;

  @ApiProperty({
    enum: MessageType,
    description: 'Type of message',
    example: 'Text',
  })
  messageType: MessageType;

  @ApiPropertyOptional({
    description: 'Message content',
    example: 'Hello everyone! How are you doing?',
  })
  content?: string;

  @ApiPropertyOptional({
    description: 'Media file URL',
    example: 'https://example.com/uploads/image.jpg',
  })
  mediaUrl?: string;

  @ApiPropertyOptional({
    description: 'Media type (mime type)',
    example: 'image/jpeg',
  })
  mediaType?: string;

  @ApiPropertyOptional({
    description: 'Media file size in bytes',
    example: 1024000,
  })
  mediaSize?: number;

  @ApiProperty({
    enum: MessageStatus,
    description: 'Message delivery status',
    example: 'Sent',
  })
  status: MessageStatus;

  @ApiProperty({
    description: 'Whether the message has been edited',
    example: false,
  })
  isEdited: boolean;

  @ApiPropertyOptional({
    description: 'Last edit timestamp',
    example: '2024-11-19T11:00:00Z',
  })
  editedAt?: Date;

  @ApiPropertyOptional({
    description: 'Reply to message ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  replyToId?: string;

  @ApiProperty({
    description: 'Message creation timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-11-19T10:00:00Z',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    type: Object,
    description: 'Sender user details (included when requested)',
  })
  sender?: {
    id: string;
    fullName: string;
    nameAr?: string;
    avatar?: string;
    role?: string;
  };

  @ApiPropertyOptional({
    type: Object,
    description: 'Reply-to message details (included when requested)',
  })
  replyTo?: {
    id: string;
    content?: string;
    sender?: {
      id: string;
      fullName: string;
    };
  };

  @ApiPropertyOptional({
    type: [String],
    description: 'List of mentioned user IDs',
  })
  mentions?: string[];
}
