import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsArray,
  ValidateNested,
  MaxLength,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ChatType } from '../../../../shared/constants/chat.enums';

export class CreateChatMemberDto {
  @ApiProperty({
    description: 'User ID to add as member',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  userId: string;

  @ApiPropertyOptional({
    description: 'Whether this member should be an admin',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isAdmin?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this member should be muted initially',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isMuted?: boolean;
}

export class CreateChatDto {
  @ApiProperty({
    enum: ChatType,
    description: 'Type of chat (Individual, Group, Broadcast, Channel)',
    example: 'Group',
  })
  @IsEnum(ChatType)
  type: ChatType;

  @ApiPropertyOptional({
    description: 'Chat name (required for Group and Channel types)',
    example: 'Grade 10 Math Class',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'Chat name in Arabic',
    example: 'صف عشرة رياضيات',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Chat description',
    example: 'Discussion group for Grade 10 Mathematics',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    description: 'Chat avatar/profile picture URL',
    example: 'https://example.com/avatar.jpg',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  avatarUrl?: string;

  @ApiPropertyOptional({
    type: [CreateChatMemberDto],
    description: 'Initial members to add to the chat (excluding creator)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateChatMemberDto)
  members?: CreateChatMemberDto[];

  @ApiPropertyOptional({
    description: 'Whether the chat should be active immediately',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
