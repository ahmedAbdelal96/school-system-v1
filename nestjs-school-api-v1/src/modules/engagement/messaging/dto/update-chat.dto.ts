import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsBoolean, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateChatDto {
  @ApiPropertyOptional({
    description: 'Updated chat name',
    example: 'Updated Grade 10 Math Class',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated chat name in Arabic',
    example: 'صف عشرة رياضيات محدث',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => value?.trim())
  nameAr?: string;

  @ApiPropertyOptional({
    description: 'Updated chat description',
    example: 'Updated discussion group for Grade 10 Mathematics',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated chat avatar URL',
    example: 'https://example.com/new-avatar.jpg',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  avatarUrl?: string;

  @ApiPropertyOptional({
    description: 'Whether the chat is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
