import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, IsNumber, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { MessageType } from '../../../../shared/constants/chat.enums';

export class CreateMessageDto {
  @ApiProperty({
    enum: MessageType,
    description: 'Type of message',
    example: 'Text',
  })
  @IsEnum(MessageType)
  messageType: MessageType;

  @ApiPropertyOptional({
    description: 'Message content (required for text messages)',
    example: 'Hello everyone! How are you doing?',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  @Transform(({ value }) => value?.trim())
  content?: string;

  @ApiPropertyOptional({
    description: 'Media file URL (for image, video, audio, file messages)',
    example: 'https://example.com/uploads/image.jpg',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  mediaUrl?: string;

  @ApiPropertyOptional({
    description: 'Media type (mime type)',
    example: 'image/jpeg',
  })
  @IsOptional()
  @IsString()
  mediaType?: string;

  @ApiPropertyOptional({
    description: 'Media file size in bytes',
    example: 1024000,
  })
  @IsOptional()
  @IsNumber()
  mediaSize?: number;

  @ApiPropertyOptional({
    description: 'Reply to message ID (for threaded replies)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}
