/**
 * Email Verification Utility Service
 *
 * Handles email verification for user accounts to ensure email ownership.
 *
 * Features:
 * - Generate secure verification tokens
 * - Send verification emails
 * - Verify tokens with expiry check
 * - Resend verification with cooldown
 * - Track verification attempts
 *
 * Security Features:
 * - Cryptographically secure random tokens
 * - Token expiry (24 hours default)
 * - Rate limiting on resend (5 minutes cooldown)
 * - Maximum resend attempts per day
 * - Tokens are single-use
 *
 * @module EmailVerificationUtil
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EncryptionUtil } from './encryption.util';

interface VerificationToken {
  token: string; // Secure random token
  expiresAt: Date; // Expiry date
  createdAt: Date; // Creation date
}

interface VerificationResult {
  isValid: boolean;
  isExpired?: boolean;
  error?: string;
}

@Injectable()
export class EmailVerificationUtil {
  private readonly logger = new Logger(EmailVerificationUtil.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly tokenExpiry: number;
  private readonly resendCooldown: number;
  private readonly maxResendAttempts: number;
  private readonly fromEmail: string;
  private readonly dashboardUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly encryptionUtil: EncryptionUtil,
  ) {
    // Load configuration
    this.tokenExpiry = this.configService.get<number>(
      'security.emailVerification.tokenExpiry',
      24 * 60 * 60 * 1000, // 24 hours
    );
    this.resendCooldown = this.configService.get<number>(
      'security.emailVerification.resendCooldown',
      5 * 60 * 1000, // 5 minutes
    );
    this.maxResendAttempts = this.configService.get<number>(
      'security.emailVerification.maxResendAttempts',
      5,
    );
    this.fromEmail =
      this.configService.get<string>('EMAIL_FROM') || 'School System <noreply@schoolsystem.com>';
    this.dashboardUrl = this.configService.get<string>('DASHBOARD_URL') || 'http://localhost:3000';

    // Initialize email transporter
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: this.configService.get<boolean>('SMTP_SECURE', false),
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASSWORD'),
      },
    });

    // Log if email is not configured properly
    if (
      !this.configService.get<string>('SMTP_USER') ||
      this.configService.get<string>('SMTP_USER') === 'your-email@gmail.com'
    ) {
      this.logger.warn('⚠️  Email is not configured. Email verification will not work.');
      this.logger.warn('⚠️  Please configure SMTP settings in .env file.');
    }
  }

  /**
   * Generates a secure verification token
   *
   * The token is cryptographically secure and URL-safe.
   * It should be sent to the user's email and stored in the database.
   *
   * @returns VerificationToken object with token and expiry
   *
   * @example
   * const { token, expiresAt } = emailVerificationUtil.generateVerificationToken();
   * // Send token to user's email
   * // Store token and expiresAt in database
   */
  generateVerificationToken(): VerificationToken {
    // Generate a secure random token (32 bytes = 64 hex characters)
    const token = this.encryptionUtil.generateToken(32);

    // Calculate expiry time
    const expiresAt = new Date(Date.now() + this.tokenExpiry);
    const createdAt = new Date();

    this.logger.log('Generated email verification token');

    return {
      token,
      expiresAt,
      createdAt,
    };
  }

  /**
   * Sends a verification email to the user
   *
   * The email contains a link with the verification token.
   * Clicking the link will verify the email address.
   *
   * @param email - User's email address
   * @param token - Verification token
   * @param userName - User's name (for personalization)
   * @returns True if email was sent successfully
   *
   * @example
   * const sent = await emailVerificationUtil.sendVerificationEmail(
   *   'user@example.com',
   *   token,
   *   'John Doe'
   * );
   */
  async sendVerificationEmail(email: string, token: string, userName?: string): Promise<boolean> {
    try {
      // Create verification link
      const verificationLink = `${this.dashboardUrl}/verify-email?token=${token}`;

      // Email HTML template
      const htmlContent = this.getVerificationEmailTemplate(verificationLink, userName);

      // Send email
      await this.transporter.sendMail({
        from: this.fromEmail,
        to: email,
        subject: 'Verify Your Email Address - Smart School System',
        html: htmlContent,
        text: `Hi ${userName || 'there'},\n\nPlease verify your email address by clicking the link below:\n\n${verificationLink}\n\nThis link will expire in 24 hours.\n\nIf you didn't create an account, please ignore this email.`,
      });

      this.logger.log(`Verification email sent to: ${email.substring(0, 3)}***`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send verification email to ${email}:`, error);
      return false;
    }
  }

  /**
   * Verifies a token against stored token data
   *
   * Checks:
   * 1. Token matches (using constant-time comparison)
   * 2. Token has not expired
   *
   * @param providedToken - Token provided by user
   * @param storedToken - Token stored in database
   * @param expiresAt - Token expiry date from database
   * @returns Verification result
   *
   * @example
   * const result = emailVerificationUtil.verifyToken(
   *   userProvidedToken,
   *   storedToken,
   *   storedExpiresAt
   * );
   * if (result.isValid) {
   *   // Mark email as verified
   * }
   */
  verifyToken(providedToken: string, storedToken: string, expiresAt: Date): VerificationResult {
    // Check if token matches (constant-time comparison)
    const isMatch = this.encryptionUtil.constantTimeCompare(providedToken, storedToken);

    if (!isMatch) {
      this.logger.warn('Invalid verification token provided');
      return {
        isValid: false,
        error: 'Invalid verification token',
      };
    }

    // Check if token has expired
    const now = new Date();
    const isExpired = now > expiresAt;

    if (isExpired) {
      this.logger.warn('Verification token has expired');
      return {
        isValid: false,
        isExpired: true,
        error: 'Verification token has expired',
      };
    }

    this.logger.log('Email verification token verified successfully');
    return {
      isValid: true,
      isExpired: false,
    };
  }

  /**
   * Checks if user can resend verification email
   *
   * Enforces:
   * - Cooldown period between resends (5 minutes default)
   * - Maximum resend attempts per day (5 default)
   *
   * @param lastSentAt - Last time verification email was sent
   * @param resendCount - Number of times email was resent today
   * @returns Object with canResend status and wait time if applicable
   *
   * @example
   * const { canResend, waitTime } = emailVerificationUtil.canResendVerification(
   *   lastSentAt,
   *   resendCount
   * );
   * if (!canResend) {
   *   // Reject resend request until cooldown finishes
   * }
   */
  canResendVerification(
    lastSentAt: Date,
    resendCount: number,
  ): { canResend: boolean; waitTime?: number; reason?: string } {
    // Check if max resend attempts reached
    if (resendCount >= this.maxResendAttempts) {
      this.logger.warn('Max resend attempts reached');
      return {
        canResend: false,
        reason: 'Maximum resend attempts reached for today',
      };
    }

    // Check cooldown period
    const now = new Date();
    const timeSinceLastSend = now.getTime() - lastSentAt.getTime();

    if (timeSinceLastSend < this.resendCooldown) {
      const waitTime = Math.ceil((this.resendCooldown - timeSinceLastSend) / 1000);
      this.logger.warn(`Resend cooldown active: ${waitTime}s remaining`);
      return {
        canResend: false,
        waitTime,
        reason: `Please wait ${waitTime} seconds before resending`,
      };
    }

    return { canResend: true };
  }

  /**
   * Sends a welcome email after successful verification
   *
   * @param email - User's email address
   * @param userName - User's name
   * @returns True if email was sent successfully
   */
  async sendWelcomeEmail(email: string, userName: string): Promise<boolean> {
    try {
      const htmlContent = this.getWelcomeEmailTemplate(userName);

      await this.transporter.sendMail({
        from: this.fromEmail,
        to: email,
        subject: 'Welcome to Smart School System!',
        html: htmlContent,
        text: `Hi ${userName},\n\nWelcome to Smart School System! Your email has been verified successfully.\n\nYou can now access all features of the platform.\n\nBest regards,\nSmart School System Team`,
      });

      this.logger.log(`Welcome email sent to: ${email.substring(0, 3)}***`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${email}:`, error);
      return false;
    }
  }

  /**
   * Checks if email verification is required for a role
   *
   * @param role - User's role
   * @returns True if verification is required
   */
  isRequiredForRole(role: string): boolean {
    const requiredRoles = this.configService.get<string[]>(
      'security.emailVerification.requiredRoles',
      ['SUPERADMIN', 'ADMIN', 'FINANCE', 'TEACHER', 'PARENT'],
    );

    return requiredRoles.includes(role);
  }

  /**
   * HTML template for verification email
   * @private
   */
  private getVerificationEmailTemplate(verificationLink: string, userName?: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 10px; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📧 Verify Your Email Address</h1>
          </div>
          <div class="content">
            <p>Hi ${userName || 'there'},</p>
            <p>Thank you for registering with Smart School System! To complete your registration and access all features, please verify your email address.</p>
            <p style="text-align: center;">
              <a href="${verificationLink}" class="button">✅ Verify Email Address</a>
            </p>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; background: white; padding: 10px; border-radius: 5px;">
              ${verificationLink}
            </p>
            <div class="warning">
              <strong>⚠️ Important:</strong> This link will expire in 24 hours.
            </div>
            <p>If you didn't create an account with Smart School System, please ignore this email.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Smart School System. All rights reserved.</p>
            <p>This is an automated email. Please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * HTML template for welcome email
   * @private
   */
  private getWelcomeEmailTemplate(userName: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to Smart School System</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          .feature { background: white; padding: 15px; margin: 10px 0; border-radius: 5px; border-left: 4px solid #667eea; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Welcome to Smart School System!</h1>
          </div>
          <div class="content">
            <p>Hi ${userName},</p>
            <p>Congratulations! Your email has been verified successfully. You now have full access to Smart School System.</p>
            <h3>What's Next?</h3>
            <div class="feature">
              📚 <strong>Explore Features:</strong> Discover all the powerful tools available in the platform.
            </div>
            <div class="feature">
              🔒 <strong>Secure Your Account:</strong> Consider enabling Two-Factor Authentication for extra security.
            </div>
            <div class="feature">
              👥 <strong>Complete Your Profile:</strong> Add more information to get the most out of the system.
            </div>
            <p style="text-align: center;">
              <a href="${this.dashboardUrl}" class="button">🚀 Go to Dashboard</a>
            </p>
            <p>If you have any questions or need help, our support team is here to assist you.</p>
            <p>Best regards,<br>Smart School System Team</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Smart School System. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Validates email format
   *
   * @param email - Email address to validate
   * @returns True if email format is valid
   */
  isValidEmailFormat(email: string): boolean {
    if (!email) {
      return false;
    }

    // RFC 5322 compliant email regex (simplified)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
