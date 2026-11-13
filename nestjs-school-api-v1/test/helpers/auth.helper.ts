/**
 * Auth Helper for Tests
 *
 * Provides utilities for authentication in tests:
 * - Generate JWT tokens
 * - Create authenticated requests
 * - Mock auth guards
 */

import { JwtService } from '@nestjs/jwt';
import { Users } from '@prisma/client';

export class AuthHelper {
  private static jwtService: JwtService;

  /**
   * Initialize JWT service for testing
   */
  static initialize(): void {
    this.jwtService = new JwtService({
      secret: process.env.JWT_ACCESS_SECRET || 'test-secret',
      signOptions: {
        expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
      },
    });
  }

  /**
   * Generate access token for a user
   */
  static generateAccessToken(user: Partial<Users>): string {
    if (!this.jwtService) {
      this.initialize();
    }

    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
      schoolId: user.schoolId,
      type: 'access',
    });
  }

  /**
   * Generate refresh token for a user
   */
  static generateRefreshToken(user: Partial<Users>): string {
    if (!this.jwtService) {
      this.initialize();
    }

    const refreshJwtService = new JwtService({
      secret: process.env.JWT_REFRESH_SECRET || 'test-refresh-secret',
      signOptions: {
        expiresIn: process.env.JWT_REFRESH_EXPIRY || '1d',
      },
    });

    return refreshJwtService.sign({
      sub: user.id,
      email: user.email,
      type: 'refresh',
    });
  }

  /**
   * Create authorization header for testing
   */
  static createAuthHeader(user: Partial<Users>): { Authorization: string } {
    const token = this.generateAccessToken(user);
    return {
      Authorization: `Bearer ${token}`,
    };
  }

  /**
   * Decode a JWT token (for testing)
   */
  static decodeToken(token: string): any {
    if (!this.jwtService) {
      this.initialize();
    }

    try {
      return this.jwtService.verify(token);
    } catch (error) {
      return null;
    }
  }

  /**
   * Create mock user for authentication
   */
  static createMockUser(overrides?: Partial<Users>): Partial<Users> {
    return {
      id: 'test-user-id',
      email: 'test@example.com',
      fullName: 'Test User',
      roleId: 'test-role-id',
      schoolId: 'test-school-id',
      status: 'Active',
      ...overrides,
    };
  }
}
