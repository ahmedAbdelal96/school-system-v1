import { PartialType } from '@nestjs/swagger';
import { CreateRateLimitDto } from './create-rate-limit.dto';

/**
 * DTO for updating an existing rate limit policy
 */
export class UpdateRateLimitDto extends PartialType(CreateRateLimitDto) {}
