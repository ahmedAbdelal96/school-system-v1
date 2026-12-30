import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import { LoginDto } from './dto';
import { AuthUserContext } from './interface/auth-user-context.interface';
import { UserQueryService } from '../users/services/user-query.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';

@Injectable()
export class AuthService {
  private readonly MAX_FAILED_ATTEMPTS = 5;
  private readonly LOCK_TIME = 15 * 60 * 1000; // 15 minutes
  private readonly IP_RATE_LIMIT = 10;
  private readonly MAX_ACTIVE_SESSIONS = 5;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly logger: AppLoggerService,
    private readonly userQueryService: UserQueryService,
    @Optional() private readonly tenantContext?: TenantContextService,
  ) {
    this.logger.setContext('AuthService');
  }

  // ======================================================
  // LOGIN
  // ======================================================
  /**
   * User Login - Complete Authentication Flow
   *
   * Authenticates user credentials and issues JWT tokens.
   * Implements comprehensive security measures:
   *
   * Security Features:
   * 1. **IP Rate Limiting** - Prevents brute force attacks from single IP
   * 2. **Account Locking** - Locks account after max failed attempts
   * 3. **Timing Attack Prevention** - Constant-time password comparison
   * 4. **Session Limiting** - Maximum concurrent sessions per user
   * 5. **Audit Logging** - Full audit trail of authentication events
   *
   * Flow:
   * 1. Check IP rate limit (10 attempts/hour)
   * 2. Fetch user by email
   * 3. Verify password (constant-time comparison)
   * 4. Check account status (Active/Inactive/Locked)
   * 5. Reset failed attempts counter
   * 6. Limit active sessions (max 5)
   * 7. Generate auth snapshot from Users module
   * 8. Issue access + refresh tokens
   * 9. Save refresh token to database
   * 10. Log successful authentication
   *
   * @param loginDto - Login credentials and metadata
   * @returns Access token, refresh token, and user context
   * @throws UnauthorizedException for various auth failures
   */
  async login(loginDto: LoginDto) {
    // Pre-auth: the user's school is unknown until the unique-email
    // lookup, and company operators have no school at all. The whole
    // credential flow is one explicit, reasoned system scope; lookups
    // stay narrowed by unique email/id and password verification.
    if (!this.tenantContext) return this.loginInternal(loginDto);
    return this.tenantContext.runAsSystem(
      () => this.loginInternal(loginDto),
      'pre-auth login credential verification',
    );
  }

  private async loginInternal(loginDto: LoginDto) {
    const { email, password, ipAddress, deviceInfo } = loginDto;

    // ============================================
    // 1. IP RATE LIMIT CHECK
    // ============================================
    // Prevent brute force attacks from single IP
    await this.checkIpRateLimit(ipAddress);

    // ============================================
    // 2. FETCH USER
    // ============================================
    const user = await this.prisma.users.findUnique({
      where: { email },
    });

    // ============================================
    // 3. PASSWORD VERIFICATION (Timing-Attack Safe)
    // ============================================
    // Use fake hash if user doesn't exist to prevent timing attacks
    // This ensures password comparison takes same time whether user exists or not
    const passwordHash =
      user?.passwordHash || '$2b$10$FAKE.HASH.TO.PREVENT.TIMING.ATTACK.ENUMERATION';

    const isPasswordValid = await bcrypt.compare(password, passwordHash);

    // ============================================
    // 4. CREDENTIAL VALIDATION
    // ============================================
    if (!user || !isPasswordValid) {
      // Log failed attempt and potentially lock account
      await this.handleFailedLogin(email, ipAddress, deviceInfo, user?.id);
      throw new UnauthorizedException('Invalid credentials');
    }

    // ============================================
    // 5. ACCOUNT STATUS CHECKS
    // ============================================
    if (user.isDeleted || user.status !== 'Active') {
      throw new UnauthorizedException(`Account ${(user.status || 'unknown').toLowerCase()}`);
    }

    if (user.lockedUntil && new Date() < user.lockedUntil) {
      const unlockTime = user.lockedUntil.toLocaleString();
      throw new UnauthorizedException(`Account locked until ${unlockTime}`);
    }

    // ============================================
    // 6. RESET FAILED ATTEMPTS (Successful Login)
    // ============================================
    await this.prisma.users.update({
      where: { id: user.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
        lastLogin: new Date(),
      },
    });

    // ============================================
    // 7. SESSION LIMIT ENFORCEMENT
    // ============================================
    // Remove oldest session if user has too many active sessions
    await this.limitActiveSessions(user.id);

    // ============================================
    // 8. GET AUTH SNAPSHOT (From Users Module)
    // ============================================
    // Single source of truth for user context
    const snapshot = await this.getAuthSnapshot(user.id);

    // ============================================
    // 9. GENERATE JWT TOKENS
    // ============================================
    const tokens = await this.generateTokens(snapshot);

    // ============================================
    // 10. SAVE REFRESH TOKEN
    // ============================================
    await this.saveRefreshToken({
      userId: snapshot.sub,
      token: tokens.refreshToken,
      ipAddress,
      deviceInfo,
    });

    // ============================================
    // 11. AUDIT LOG
    // ============================================
    await this.logAudit(snapshot.sub, 'login_success', 'auth', {
      schoolId: snapshot.schoolId,
      roles: snapshot.roles,
      personas: snapshot.personas,
      ipAddress,
      deviceInfo,
    });

    // ============================================
    // 12. RETURN SUCCESS RESPONSE
    // ============================================
    return {
      status: 'success',
      message: 'Login successful',
      user: {
        id: snapshot.sub,
        schoolId: snapshot.schoolId,
        roles: snapshot.roles,
        personas: snapshot.personas,
        activePersona: snapshot.activePersona,
        mustChangePassword: user.mustChangePassword,
      },
      ...tokens,
    };
  }

  // ======================================================
  // REFRESH TOKEN
  // ======================================================
  /**
   * Refresh Access Token
   *
   * Issues a new access token using a valid refresh token.
   * The refresh token itself is NOT rotated (remains valid).
   *
   * Security checks:
   * 1. Refresh token exists in database
   * 2. Refresh token has not expired
   * 3. User exists and is active
   * 4. Token version matches (not revoked)
   *
   * @param refreshToken - The refresh token JWT
   * @returns New access token with same refresh token
   * @throws UnauthorizedException if token is invalid or revoked
   */
  async refreshAccessToken(refreshToken: string) {
    // Verify JWT signature and decode payload
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Check if token exists in database (not deleted)
    const storedToken = await this.prisma.refreshTokens.findUnique({
      where: { token: refreshToken },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token not found');
    }

    // Check token expiration
    if (storedToken.expiresAt < new Date()) {
      // Clean up expired token
      await this.prisma.refreshTokens.delete({
        where: { id: storedToken.id },
      });
      throw new UnauthorizedException('Refresh token expired');
    }

    // Get fresh auth snapshot from Users module
    const snapshot = await this.userQueryService.getAuthSnapshot(storedToken.userId);

    // Check if snapshot exists
    if (!snapshot) {
      throw new UnauthorizedException('User no longer exists');
    }

    // Verify token version (check if revoked)
    if (payload.tokenVersion !== snapshot.tokenVersion) {
      // Token has been revoked, delete it
      await this.prisma.refreshTokens.delete({
        where: { id: storedToken.id },
      });
      throw new UnauthorizedException('Token has been revoked');
    }

    // Generate new access token with fresh snapshot
    const accessToken = await this.generateAccessToken(snapshot);

    return {
      status: 'success',
      message: 'Token refreshed successfully',
      data: {
        accessToken,
        refreshToken, // Same refresh token (no rotation)
        expiresIn: this.config.get<string>('jwt.accessExpiry'),
      },
    };
  }

  // ======================================================
  // LOGOUT
  // ======================================================
  /**
   * User Logout - Single or All Sessions
   *
   * Terminates user sessions by:
   * 1. Deleting refresh tokens from database
   * 2. Incrementing token version (invalidates all existing tokens)
   *
   * **Single Session Logout:**
   * - Deletes specific refresh token
   * - Other sessions remain active
   * - Access token remains valid until expiration
   *
   * **All Sessions Logout:**
   * - Deletes ALL refresh tokens for user
   * - Increments tokenVersion (revokes all access tokens)
   * - User must re-login on all devices
   *
   * Security Note:
   * - Access tokens are stateless (cannot be revoked immediately)
   * - They remain valid until expiration (typically 15-60 minutes)
   * - TokenVersion increment prevents refresh after access token expires
   *
   * @param userId - User ID from JWT
   * @param refreshToken - Optional specific refresh token to revoke
   * @returns Success message
   */
  async logout(userId: string, refreshToken?: string) {
    // ============================================
    // DELETE REFRESH TOKEN(S)
    // ============================================
    if (refreshToken) {
      // Single session logout
      await this.prisma.refreshTokens.deleteMany({
        where: { userId, token: refreshToken },
      });
    } else {
      // All sessions logout
      await this.prisma.refreshTokens.deleteMany({
        where: { userId },
      });
    }

    // ============================================
    // INCREMENT TOKEN VERSION (Revoke All Tokens)
    // ============================================
    // This invalidates all existing access tokens on next refresh
    await this.prisma.users.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });

    // ============================================
    // AUDIT LOG
    // ============================================
    await this.logAudit(userId, 'logout', 'auth', {
      scope: refreshToken ? 'single' : 'all',
    });

    return { message: 'Logged out successfully' };
  }

  // ======================================================
  // FORCE CHANGE PASSWORD
  // ======================================================
  /**
   * Force Change Password
   *
   * Used when a user is required to change their password on first login.
   * This typically happens when:
   * - An auto-generated password was assigned during account creation
   * - An admin reset the user's password
   * - A security policy requires password change
   *
   * Flow:
   * 1. Verify current password
   * 2. Validate new password meets requirements
   * 3. Update password hash
   * 4. Set mustChangePassword = false
   * 5. Increment token version (invalidate existing sessions)
   * 6. Issue new tokens (user stays logged in)
   *
   * @param userId - User ID from JWT
   * @param currentPassword - Current/temporary password
   * @param newPassword - New password
   * @returns Success message with new tokens
   * @throws UnauthorizedException if current password is wrong
   * @throws BadRequestException if passwords don't meet requirements
   */
  async forceChangePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    // ============================================
    // 1. FETCH USER
    // ============================================
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        mustChangePassword: true,
        schoolId: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    // ============================================
    // 2. VERIFY CURRENT PASSWORD
    // ============================================
    const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // ============================================
    // 3. VALIDATE NEW PASSWORD
    // ============================================
    // Check password is different from current
    const isSamePassword = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSamePassword) {
      throw new BadRequestException('New password must be different from current password');
    }

    // ============================================
    // 4. UPDATE PASSWORD
    // ============================================
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.users.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false, // Password has been changed
        tokenVersion: { increment: 1 }, // Invalidate all existing tokens
      },
    });

    // ============================================
    // 5. GENERATE NEW TOKENS
    // ============================================
    const snapshot = await this.getAuthSnapshot(userId);
    const tokens = await this.generateTokens(snapshot);

    // ============================================
    // 6. AUDIT LOG
    // ============================================
    await this.logAudit(userId, 'password_changed', 'auth', {
      reason: 'force_change',
      wasRequired: user.mustChangePassword,
    });

    this.logger.log(`Password force-changed for user: ${userId}`);

    return {
      status: 'success',
      message: 'Password changed successfully',
      ...tokens,
    };
  }

  // ======================================================
  // SWITCH PERSONA
  // ======================================================
  /**
   * Switch Active Persona
   *
   * Allows a user with multiple personas to switch their active persona.
   * Issues a new access token with the updated persona context.
   *
   * Business rules:
   * - User must have the target persona assigned
   * - If already active, no new token is issued
   * - Refresh token remains valid (no re-authentication required)
   *
   * @param user - Current auth context
   * @param newPersona - Target persona to switch to
   * @returns New access token with updated persona
   * @throws ForbiddenException if persona not assigned to user
   */
  async switchPersona(user: AuthUserContext, newPersona: string) {
    // Validate persona is assigned to user
    if (!user.personas.includes(newPersona)) {
      throw new ForbiddenException(`Persona '${newPersona}' is not assigned to this user`);
    }

    // Check if already active (no action needed)
    if (user.activePersona === newPersona) {
      return {
        message: 'Persona already active',
        accessToken: null,
      };
    }

    // Create updated context with new active persona
    const updatedContext: AuthUserContext = {
      ...user,
      activePersona: newPersona,
    };

    // Generate new access token
    const accessToken = await this.jwtService.signAsync(updatedContext, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiry') as any,
    });

    // Audit log
    await this.logAudit(user.sub, 'persona_switched', 'auth', {
      from: user.activePersona,
      to: newPersona,
    });

    return {
      message: 'Persona switched successfully',
      accessToken,
    };
  }

  // ======================================================
  // SESSION MANAGEMENT
  // ======================================================
  /**
   * Get Active Sessions
   *
   * Returns all active refresh tokens (sessions) for the user.
   * Each refresh token represents a login session from a device.
   *
   * Expired tokens are filtered out.
   *
   * @param userId - User ID
   * @returns List of active sessions with metadata
   */
  async getActiveSessions(userId: string) {
    const sessions = await this.prisma.refreshTokens.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() }, // Only active tokens
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        ipAddress: true,
        deviceInfo: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((session) => ({
      sessionId: session.id,
      ipAddress: session.ipAddress || 'Unknown',
      deviceInfo: session.deviceInfo || 'Unknown device',
      loginAt: session.createdAt,
      expiresAt: session.expiresAt,
      isCurrentSession: false, // TODO: Compare with current refresh token if available
    }));
  }

  /**
   * Terminate Session
   *
   * Terminates a specific user session by deleting the refresh token.
   * The user can only terminate their own sessions.
   *
   * Security:
   * - Validates session belongs to user
   * - Access token remains valid until expiration (stateless)
   * - User must re-login after all tokens expire
   *
   * @param userId - User ID (from JWT)
   * @param sessionId - Refresh token ID to terminate
   * @throws NotFoundException if session not found or doesn't belong to user
   */
  async terminateSession(userId: string, sessionId: string) {
    // Find session and verify ownership
    const session = await this.prisma.refreshTokens.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.userId !== userId) {
      throw new ForbiddenException("Cannot terminate another user's session");
    }

    // Delete session
    await this.prisma.refreshTokens.delete({
      where: { id: sessionId },
    });

    // Audit log
    await this.logAudit(userId, 'session_terminated', 'auth', {
      sessionId,
      ipAddress: session.ipAddress,
      deviceInfo: session.deviceInfo,
    });

    return {
      message: 'Session terminated successfully',
      sessionId,
    };
  }

  // ======================================================
  // TOKEN HELPERS
  // ======================================================
  private async generateTokens(snapshot: AuthUserContext) {
    const payload = { ...snapshot };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: this.config.get<string>('jwt.accessExpiry') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get<string>('jwt.refreshExpiry') as any,
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.get<string>('jwt.accessExpiry'),
      refreshExpiresIn: this.config.get<string>('jwt.refreshExpiry'),
    };
  }

  private async generateAccessToken(snapshot: AuthUserContext) {
    return this.jwtService.signAsync(snapshot, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiry') as any,
    });
  }

  // ======================================================
  // AUTH SNAPSHOT (SOURCE OF TRUTH)
  // ======================================================
  /**
   * Get Auth Snapshot - DEPRECATED
   *
   * This method is being replaced by UsersService.getAuthSnapshot()
   * to maintain proper separation of concerns.
   *
   * @deprecated Use UsersService.getAuthSnapshot() instead
   * @private
   */
  private async getAuthSnapshot(userId: string): Promise<AuthUserContext> {
    // Delegate to Users module (single source of truth)
    const snapshot = await this.userQueryService.getAuthSnapshot(userId);
    if (!snapshot) {
      throw new UnauthorizedException('User not found');
    }
    return snapshot;
  }

  // ======================================================
  // SECURITY HELPERS
  // ======================================================
  private async handleFailedLogin(
    email: string,
    ipAddress?: string,
    deviceInfo?: string,
    userId?: string,
  ) {
    await this.prisma.failedLogins.create({
      data: {
        email,
        ipAddress,
        userAgent: deviceInfo,
        failureReason: 'invalid_credentials',
      },
    });

    if (!userId) return;

    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { failedAttempts: true },
    });

    const attempts = (user?.failedAttempts || 0) + 1;

    const updateData: any = {
      failedAttempts: attempts,
      lastFailedLogin: new Date(),
    };

    if (attempts >= this.MAX_FAILED_ATTEMPTS) {
      updateData.lockedUntil = new Date(Date.now() + this.LOCK_TIME);
    }

    await this.prisma.users.update({
      where: { id: userId },
      data: updateData,
    });
  }

  private async checkIpRateLimit(ipAddress?: string) {
    if (!ipAddress) return;

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const attempts = await this.prisma.failedLogins.count({
      where: {
        ipAddress,
        attemptedAt: { gte: oneHourAgo },
      },
    });

    if (attempts >= this.IP_RATE_LIMIT) {
      throw new UnauthorizedException('Too many login attempts');
    }
  }

  private async limitActiveSessions(userId: string) {
    const active = await this.prisma.refreshTokens.count({
      where: {
        userId,
        expiresAt: { gt: new Date() },
      },
    });

    if (active < this.MAX_ACTIVE_SESSIONS) return;

    const oldest = await this.prisma.refreshTokens.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (oldest) {
      await this.prisma.refreshTokens.delete({ where: { id: oldest.id } });
    }
  }

  private async saveRefreshToken(data: {
    userId: string;
    token: string;
    ipAddress?: string;
    deviceInfo?: string;
  }) {
    const refreshExpiry = this.config.get<string>('jwt.refreshExpiry') || '7d';

    const expiresAt = new Date(Date.now() + this.parseExpiryToMs(refreshExpiry));

    await this.prisma.refreshTokens.create({
      data: {
        userId: data.userId,
        token: data.token,
        ipAddress: data.ipAddress,
        deviceInfo: data.deviceInfo,
        expiresAt,
      },
    });
  }

  private parseExpiryToMs(expiry: string): number {
    const map = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    const [, value, unit] = expiry.match(/^(\d+)([smhd])$/) || [];
    if (!value || !unit) {
      throw new BadRequestException('Invalid expiry format');
    }
    return parseInt(value, 10) * map[unit];
  }

  private async logAudit(
    userId: string,
    action: string,
    category: string,
    details?: any,
    ipAddress?: string,
    userAgent?: string,
  ) {
    await this.prisma.auditLogs.create({
      data: {
        userId,
        action,
        category,
        details,
        ipAddress,
        userAgent,
      },
    });
  }
}
