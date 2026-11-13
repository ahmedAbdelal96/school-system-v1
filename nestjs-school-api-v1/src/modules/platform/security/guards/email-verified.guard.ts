/**
 * Email Verified Guard
 *
 * Ensures that the user's email is verified before accessing protected routes.
 * This guard should be applied to routes that require email verification.
 *
 * Usage:
 * @UseGuards(JwtAuthGuard, EmailVerifiedGuard)
 * @RequireEmailVerification() // Optional decorator to override default behavior
 *
 * @module EmailVerifiedGuard
 */

import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { EmailVerificationUtil } from '../../../../common/utils/security';

/**
 * Decorator to mark routes that require email verification
 * Can be applied at controller or method level
 */
export const RequireEmailVerification = () => Reflect.metadata('requireEmailVerification', true);

/**
 * Decorator to skip email verification check
 * Useful for routes that should be accessible without verified email
 */
export const SkipEmailVerification = () => Reflect.metadata('skipEmailVerification', true);

@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
    private emailVerificationUtil: EmailVerificationUtil,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if email verification is enabled globally
    const isEnabled = this.configService.get<boolean>('security.emailVerification.enabled', true);

    if (!isEnabled) {
      return true; // Email verification is disabled, allow access
    }

    // Check if route explicitly skips email verification
    const skipVerification = this.reflector.getAllAndOverride<boolean>('skipEmailVerification', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipVerification) {
      return true; // Skip verification for this route
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Check if email verification is required for user's role
    const isRequiredForRole = this.emailVerificationUtil.isRequiredForRole(user.role);

    // Check if route explicitly requires email verification
    const requireVerification = this.reflector.getAllAndOverride<boolean>(
      'requireEmailVerification',
      [context.getHandler(), context.getClass()],
    );

    // If not required for role and not explicitly required, allow access
    if (!isRequiredForRole && !requireVerification) {
      return true;
    }

    // Check if user's email is verified
    if (!user.emailVerified) {
      throw new ForbiddenException(
        'Email verification required. Please verify your email address to access this resource.',
      );
    }

    return true;
  }
}
