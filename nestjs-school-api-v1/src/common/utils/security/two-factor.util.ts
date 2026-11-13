/**
 * Two-Factor Authentication (2FA) Utility Service
 *
 * Implements TOTP (Time-based One-Time Password) authentication using the
 * industry-standard algorithm (RFC 6238).
 *
 * Features:
 * - Generate 2FA secrets for users
 * - Generate QR codes for authenticator apps (Google Authenticator, Authy, etc.)
 * - Verify TOTP codes with time window tolerance
 * - Backup codes generation for account recovery
 * - Support for multiple authenticator apps
 *
 * Security Considerations:
 * - Uses SHA-1 algorithm (standard for TOTP, widely supported)
 * - 30-second time step (standard)
 * - 6-digit codes (standard)
 * - Time window of ±2 steps to handle clock drift
 * - Secrets are base32 encoded (standard for TOTP)
 *
 * @module TwoFactorUtil
 */

import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import { EncryptionUtil } from './encryption.util';

interface TwoFactorSecret {
  secret: string; // Base32 encoded secret
  otpAuthUrl: string | undefined; // OTP Auth URL for QR code
  qrCodeDataUrl: string; // Data URL of QR code image
  backupCodes: string[]; // Backup codes for account recovery
}

interface TwoFactorVerificationResult {
  isValid: boolean;
  delta?: number; // Time step difference (0 = exact match, ±1/±2 = within window)
}

@Injectable()
export class TwoFactorUtil {
  private readonly logger = new Logger(TwoFactorUtil.name);
  private readonly issuer: string;
  private readonly window: number;
  private readonly step: number;
  private readonly algorithm: 'sha1' | 'sha256' | 'sha512';
  private readonly digits: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly encryptionUtil: EncryptionUtil,
  ) {
    // Load 2FA configuration
    this.issuer = this.configService.get<string>(
      'security.twoFactor.issuer',
      'Smart School System',
    );
    this.window = this.configService.get<number>('security.twoFactor.window', 2);
    this.step = this.configService.get<number>('security.twoFactor.step', 30);
    this.algorithm = this.configService.get<'sha1' | 'sha256' | 'sha512'>(
      'security.twoFactor.algorithm',
      'sha1',
    );
    this.digits = this.configService.get<number>('security.twoFactor.digits', 6);
  }

  /**
   * Generates a new 2FA secret for a user
   *
   * Process:
   * 1. Generate a random base32 secret using speakeasy
   * 2. Create OTP Auth URL (for QR code)
   * 3. Generate QR code as data URL
   * 4. Generate backup codes for account recovery
   *
   * The secret should be stored encrypted in the database.
   * The QR code should be shown to the user once during setup.
   *
   * @param userEmail - User's email (displayed in authenticator app)
   * @param userName - User's name (optional, for display)
   * @returns TwoFactorSecret object with secret, QR code, and backup codes
   *
   * @example
   * const twoFactorData = await twoFactorUtil.generateSecret('user@example.com', 'John Doe');
   * // Show QR code to user: twoFactorData.qrCodeDataUrl
   * // Store encrypted secret: twoFactorData.secret
   * // Show backup codes to user: twoFactorData.backupCodes
   */
  async generateSecret(userEmail: string, userName?: string): Promise<TwoFactorSecret> {
    try {
      // Generate secret using speakeasy
      const secret = speakeasy.generateSecret({
        name: userName ? `${this.issuer} (${userName})` : `${this.issuer} (${userEmail})`,
        issuer: this.issuer,
        length: 32, // Secret length (32 bytes = 256 bits)
        symbols: false, // No symbols in secret (base32 only)
      });

      // Generate QR code as data URL
      if (!secret.otpauth_url) {
        throw new InternalServerErrorException('Failed to generate OTP auth URL');
      }

      const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url, {
        errorCorrectionLevel: 'H', // High error correction
        type: 'image/png',
        width: this.configService.get<number>('security.twoFactor.qrCodeSize', 200),
        margin: 2,
      });

      // Generate backup codes (8 codes, 10 characters each)
      const backupCodes = this.generateBackupCodes(8);

      this.logger.log(`Generated 2FA secret for user: ${userEmail.substring(0, 3)}***`);

      return {
        secret: secret.base32, // Base32 encoded secret
        otpAuthUrl: secret.otpauth_url,
        qrCodeDataUrl,
        backupCodes,
      };
    } catch (error) {
      this.logger.error('Failed to generate 2FA secret:', error);
      throw new InternalServerErrorException('Failed to generate 2FA secret');
    }
  }

  /**
   * Verifies a TOTP code against a secret
   *
   * Uses a time window to account for clock drift:
   * - Window of 2 means codes from 2 steps before/after current time are valid
   * - With 30s steps, this gives a ±60s tolerance
   *
   * @param token - 6-digit TOTP code from user
   * @param secret - User's base32 encoded secret (from database)
   * @returns Verification result with validity and time delta
   *
   * @example
   * const result = twoFactorUtil.verifyToken('123456', userSecret);
   * if (result.isValid) {
   *   // Code is valid
   *   // result.delta shows time step difference (0 = exact match)
   * }
   */
  verifyToken(token: string, secret: string): TwoFactorVerificationResult {
    try {
      // Verify the token
      const result = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window: this.window,
        step: this.step,
        algorithm: this.algorithm,
        digits: this.digits,
      });

      // speakeasy returns false or a delta (time step difference)
      if (result === false) {
        this.logger.warn('Invalid 2FA token provided');
        return { isValid: false };
      }

      // Result is a number (delta) if valid
      const delta = typeof result === 'number' ? result : 0;

      this.logger.log(`2FA token verified successfully (delta: ${delta} steps)`);

      return {
        isValid: true,
        delta,
      };
    } catch (error) {
      this.logger.error('2FA token verification failed:', error);
      return { isValid: false };
    }
  }

  /**
   * Generates a current TOTP code for testing/verification
   * Useful for testing or generating codes server-side if needed
   *
   * @param secret - Base32 encoded secret
   * @returns Current 6-digit TOTP code
   *
   * @example
   * const currentCode = twoFactorUtil.generateCurrentToken(userSecret);
   * // Returns: "123456"
   */
  generateCurrentToken(secret: string): string {
    return speakeasy.totp({
      secret,
      encoding: 'base32',
      step: this.step,
      algorithm: this.algorithm,
      digits: this.digits,
    });
  }

  /**
   * Generates backup codes for account recovery
   *
   * Backup codes are one-time use codes that can be used if the user
   * loses access to their authenticator app.
   *
   * Best Practices:
   * - Generate 8-10 codes
   * - Store them hashed in the database
   * - Mark as used when consumed
   * - Allow regeneration (invalidates old codes)
   *
   * @param count - Number of backup codes to generate (default: 8)
   * @returns Array of backup codes
   *
   * @example
   * const codes = twoFactorUtil.generateBackupCodes(8);
   * // Returns: ["ABCD-EFGH-IJKL", "MNOP-QRST-UVWX", ...]
   */
  generateBackupCodes(count: number = 8): string[] {
    const codes: string[] = [];

    for (let i = 0; i < count; i++) {
      // Generate a random 12-character code (3 groups of 4)
      const randomString = this.encryptionUtil.generateRandomString(
        12,
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      );
      const matches = randomString.match(/.{1,4}/g);

      if (!matches) {
        throw new InternalServerErrorException('Failed to generate backup code');
      }

      const code = matches.join('-');
      codes.push(code);
    }

    return codes;
  }

  /**
   * Hashes a backup code for storage
   * Backup codes should be stored hashed, like passwords
   *
   * @param code - Backup code to hash
   * @returns Hashed code
   */
  hashBackupCode(code: string): string | null {
    // Remove dashes before hashing
    const cleanCode = code.replace(/-/g, '');
    return this.encryptionUtil.hash(cleanCode);
  }

  /**
   * Verifies a backup code against a hashed version
   *
   * @param code - Code provided by user
   * @param hashedCode - Hashed code from database
   * @returns True if code matches
   */
  verifyBackupCode(code: string, hashedCode: string): boolean {
    const cleanCode = code.replace(/-/g, '');
    const hash = this.encryptionUtil.hash(cleanCode);
    if (!hash) {
      return false;
    }
    return this.encryptionUtil.constantTimeCompare(hash, hashedCode);
  }

  /**
   * Checks if 2FA is mandatory for a specific role
   *
   * @param role - User's role
   * @returns True if 2FA is mandatory for this role
   */
  isMandatoryForRole(role: string): boolean {
    const mandatoryRoles = this.configService.get<string[]>('security.twoFactor.mandatoryRoles', [
      'SUPERADMIN',
      'ADMIN',
      'FINANCE',
    ]);

    return mandatoryRoles.includes(role);
  }

  /**
   * Validates a 2FA token format (client-side validation)
   *
   * @param token - Token to validate
   * @returns True if format is valid (6 digits)
   */
  isValidTokenFormat(token: string): boolean {
    if (!token) {
      return false;
    }

    // Token should be exactly 6 digits
    const tokenRegex = /^\d{6}$/;
    return tokenRegex.test(token);
  }

  /**
   * Validates a backup code format
   *
   * @param code - Backup code to validate
   * @returns True if format is valid (XXXX-XXXX-XXXX)
   */
  isValidBackupCodeFormat(code: string): boolean {
    if (!code) {
      return false;
    }

    // Backup code should be in format: XXXX-XXXX-XXXX
    const codeRegex = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
    return codeRegex.test(code.toUpperCase());
  }

  /**
   * Generates a QR code from an OTP Auth URL
   * Useful if you need to regenerate QR code from existing secret
   *
   * @param otpAuthUrl - OTP Auth URL
   * @returns QR code as data URL
   */
  async generateQRCode(otpAuthUrl: string): Promise<string> {
    try {
      return await QRCode.toDataURL(otpAuthUrl, {
        errorCorrectionLevel: 'H',
        type: 'image/png',
        width: this.configService.get<number>('security.twoFactor.qrCodeSize', 200),
        margin: 2,
      });
    } catch (error) {
      this.logger.error('Failed to generate QR code:', error);
      throw new InternalServerErrorException('Failed to generate QR code');
    }
  }

  /**
   * Creates an OTP Auth URL from a secret
   * Useful for regenerating OTP Auth URL from existing secret
   *
   * @param secret - Base32 encoded secret
   * @param userEmail - User's email
   * @param userName - User's name (optional)
   * @returns OTP Auth URL
   */
  createOTPAuthUrl(secret: string, userEmail: string, userName?: string): string {
    const label = userName
      ? `${this.issuer}:${userName} (${userEmail})`
      : `${this.issuer}:${userEmail}`;

    return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(this.issuer)}&algorithm=${this.algorithm.toUpperCase()}&digits=${this.digits}&period=${this.step}`;
  }

  /**
   * Estimates time remaining for current TOTP code
   * Useful for showing countdown to user
   *
   * @returns Seconds remaining until code expires
   */
  getTimeRemaining(): number {
    const now = Math.floor(Date.now() / 1000);
    const timeRemaining = this.step - (now % this.step);
    return timeRemaining;
  }
}
