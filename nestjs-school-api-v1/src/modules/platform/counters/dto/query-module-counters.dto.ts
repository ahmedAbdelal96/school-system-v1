import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class QueryModuleCountersDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'scope can only contain letters, numbers, underscore, and dash',
  })
  scope?: string = 'list';
}
