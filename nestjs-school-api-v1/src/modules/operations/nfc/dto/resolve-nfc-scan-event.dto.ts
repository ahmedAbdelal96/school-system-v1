import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBooleanString, IsOptional } from 'class-validator';

export class ResolveNfcScanEventQueryDto {
  @ApiPropertyOptional({
    description: 'Retry a previously failed resolution',
    example: 'true',
  })
  @IsOptional()
  @IsBooleanString()
  retry?: string;
}
