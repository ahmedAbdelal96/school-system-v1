import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, MinLength } from 'class-validator';

export class WorkflowActionDto {
  @ApiPropertyOptional({
    description: 'Reason for the action (required for rejection)',
    example: 'Content needs to be reviewed by principal',
  })
  @IsOptional()
  @IsString()
  @MinLength(10)
  reason?: string;
}

export class SchedulePublishDto {
  @ApiProperty({
    description: 'Scheduled publish date/time',
    example: '2024-12-01T09:00:00Z',
  })
  @IsString()
  publishAt: string;
}
