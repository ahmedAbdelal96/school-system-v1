import { SetMetadata } from '@nestjs/common';

/**
 * Skip Rate Limit Decorator
 * Use this decorator to skip rate limiting for specific endpoints
 *
 * @example
 * @SkipRateLimit()
 * @Get('public-endpoint')
 * getPublicData() {
 *   return this.service.getPublicData();
 * }
 */
export const SkipRateLimit = () => SetMetadata('skipRateLimit', true);
