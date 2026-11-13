import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUrl, IsOptional, IsBoolean } from 'class-validator';

export class AddPhotoDto {
  @ApiProperty({
    description: 'Photo URL',
    example: 'https://storage.example.com/photos/event-123.jpg',
  })
  @IsString()
  @IsUrl()
  photoUrl: string;

  @ApiPropertyOptional({
    description: 'Thumbnail URL',
    example: 'https://storage.example.com/photos/event-123-thumb.jpg',
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  thumbnailUrl?: string;

  @ApiPropertyOptional({
    description: 'Photo caption',
    example: 'Students performing at the cultural day',
  })
  @IsOptional()
  @IsString()
  caption?: string;

  @ApiPropertyOptional({
    description: 'Photo caption in Arabic',
    example: 'الطلاب يقدمون عرضاً في اليوم الثقافي',
  })
  @IsOptional()
  @IsString()
  captionAr?: string;

  @ApiPropertyOptional({
    description: 'Set as cover photo',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isCover?: boolean;
}
