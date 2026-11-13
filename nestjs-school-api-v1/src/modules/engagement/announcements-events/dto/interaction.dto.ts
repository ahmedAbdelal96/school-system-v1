import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsEnum, IsUUID } from 'class-validator';
import { ReactionType, CommentStatus } from '../../../../shared/constants/announcement-event.enums';

export class CreateCommentDto {
  @ApiProperty({
    description: 'Comment content',
    example: 'This is very helpful information!',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({
    description: 'Parent comment ID (for replies)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class UpdateCommentDto {
  @ApiProperty({
    description: 'Updated comment content',
    example: 'This is very helpful information! Updated.',
  })
  @IsString()
  @IsNotEmpty()
  content: string;
}

export class CreateReactionDto {
  @ApiProperty({
    description: 'Reaction type',
    enum: ReactionType,
    example: ReactionType.Like,
  })
  @IsEnum(ReactionType)
  type: ReactionType;
}

export class RsvpDto {
  @ApiProperty({
    description: 'RSVP status',
    example: 'Attending',
    enum: ['Attending', 'NotAttending', 'Maybe'],
  })
  @IsString()
  @IsNotEmpty()
  status: 'Attending' | 'NotAttending' | 'Maybe';

  @ApiPropertyOptional({
    description: 'Number of attendees',
    example: 2,
    minimum: 1,
  })
  @IsOptional()
  attendeesCount?: number = 1;
}

export class ModerateCommentDto {
  @ApiProperty({
    description: 'Moderation action',
    enum: CommentStatus,
    example: CommentStatus.Approved,
  })
  @IsEnum(CommentStatus)
  status: CommentStatus;

  @ApiPropertyOptional({
    description: 'Moderator comment',
    example: 'Approved for publication',
  })
  @IsOptional()
  @IsString()
  moderatorNote?: string;
}
