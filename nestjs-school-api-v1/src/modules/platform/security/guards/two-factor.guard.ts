/**
 * Two-Factor Authentication Guard
 *
 * Ensures that users who have 2FA enabled complete the second factor
 * before accessing protected routes.
 *
 * Flow:
 * 1. User logs in with username/password
 * 2. If 2FA is enabled, user receives partial JWT with twoFactorPending flag
 * 3. User provides 2FA code
 * 4. If valid, user receives full JWT with twoFactorVerified flag
 * 5. This guard checks for twoFactorVerified flag on protected routes
 *
 * Usage:
 * @UseGuards(JwtAuthGuard, TwoFactorGuard)
 * @RequireTwoFactor() // Optional decorator to enforce 2FA
 *
 * @module TwoFactorGuard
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
import { TwoFactorUtil } from '../../../../common/utils/security';

/**
 * Decorator to mark routes that require 2FA verification
 * Can be applied at controller or method level
 */
export const RequireTwoFactor = () => Reflect.metadata('requireTwoFactor', true);

/**
 * Decorator to skip 2FA verification check
 * Useful for routes like /auth/verify-2fa itself
 */
export const SkipTwoFactor = () => Reflect.metadata('skipTwoFactor', true);

@Injectable()
export class TwoFactorGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
    private twoFactorUtil: TwoFactorUtil,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if 2FA is enabled globally
    const isEnabled = this.configService.get<boolean>('security.twoFactor.enabled', true);

    if (!isEnabled) {
      return true; // 2FA is disabled globally, allow access
    }

    // Check if route explicitly skips 2FA verification
    const skipTwoFactor = this.reflector.getAllAndOverride<boolean>('skipTwoFactor', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipTwoFactor) {
      return true; // Skip 2FA for this route
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Check if user has 2FA enabled
    if (!user.twoFactorEnabled) {
      // 2FA not enabled for this user
      // Check if 2FA is mandatory for their role
      const isMandatory = this.twoFactorUtil.isMandatoryForRole(user.role);

      if (isMandatory) {
        throw new ForbiddenException(
          'Two-Factor Authentication is mandatory for your role. Please enable 2FA in your account settings.',
        );
      }

      // Check if route explicitly requires 2FA
      const requireTwoFactor = this.reflector.getAllAndOverride<boolean>('requireTwoFactor', [
        context.getHandler(),
        context.getClass(),
      ]);

      if (requireTwoFactor) {
        throw new ForbiddenException(
          'This resource requires Two-Factor Authentication. Please enable 2FA in your account settings.',
        );
      }

      return true; // 2FA not required
    }

    // User has 2FA enabled, check if they've verified it in this session
    if (!user.twoFactorVerified) {
      throw new UnauthorizedException(
        'Two-Factor Authentication required. Please complete 2FA verification.',
      );
    }

    return true; // 2FA verified, allow access
  }
}
