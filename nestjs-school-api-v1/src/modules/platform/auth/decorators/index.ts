/**
 * Auth Decorators Export Index
 *
 * **Active Decorators:**
 * - @Auth() - Unified authorization decorator (RECOMMENDED)
 * - @Public() - Mark routes as public (bypass authentication)
 * - @CurrentUser() - Extract user context from request
 * - @CurrentSchool() - Extract schoolId from user context
 */

// Core decorators
export * from './auth.decorator'; // ⭐ Primary decorator
export * from './public.decorator';
export * from './current-user.decorator';
export * from './current-school.decorator';
