import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class EditMessageDto {
  @ApiProperty({
    description: 'Updated message content',
    example: 'Updated message text',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  @Transform(({ value }) => value?.trim())
  content: string;
}
