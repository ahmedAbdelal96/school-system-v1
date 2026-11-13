import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination-query.dto';

export class QueryNfcCardHistoryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Start date for history filtering',
    example: '2026-04-29T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'from must be a valid ISO 8601 date string' })
  from?: string;

  @ApiPropertyOptional({
    description: 'End date for history filtering',
    example: '2026-04-29T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString({}, { message: 'to must be a valid ISO 8601 date string' })
  to?: string;
}
